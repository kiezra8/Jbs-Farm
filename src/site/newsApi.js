// SACCO news / updates. Table + storage bucket: supabase/sacco_news_schema.sql
import { supabase } from '../services/supabaseClient'
import { compressImage } from './imageUtils'
import { withOffline } from './offline'

const BUCKET = 'sacco-news'
export const MAX_VIDEO_MB = 50
export const MAX_IMAGES = 6

function fail(error, fallback) {
  if (!error) return
  console.warn('[news]', error)
  const missing = error.code === 'PGRST205' || /schema cache|does not exist|Bucket not found/i.test(error.message || '')
  throw new Error(missing ? 'News is not set up yet: run supabase/sacco_news_schema.sql in Supabase.' : (error.message || fallback))
}

/** Posts members can see right now, newest first. */
export const listActiveNews = () => withOffline('news', loadActiveNews)
async function loadActiveNews() {
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('saccoNews')
    .select('*')
    .lte('visibleFrom', now)
    .or(`visibleUntil.is.null,visibleUntil.gt.${now}`)
    .order('visibleFrom', { ascending: false })
  if (error) { console.warn('[news]', error); throw Object.assign(new Error('Updates could not be loaded. Please try again later.'), { offline: /fetch|network/i.test(error.message || '') }) }
  return data || []
}

/** Everything, for the admin. */
export async function listAllNews() {
  const { data, error } = await supabase.from('saccoNews').select('*').order('createdAt', { ascending: false })
  fail(error, 'Could not load news')
  return data || []
}

async function upload(fileOrBlob, ext, contentType) {
  const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, fileOrBlob, { contentType, upsert: false })
  fail(error, 'Upload failed')
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return { url: data.publicUrl, path }
}

const dataUrlToBlob = async (dataUrl) => (await fetch(dataUrl)).blob()

/**
 * post: { title, body, mediaType, imageFiles: File[], videoUrl, videoFile: File, visibleFrom, visibleUntil }
 * onProgress(text) reports each step.
 */
export async function createNews(post, onProgress = () => {}) {
  const images = []
  const uploadedPaths = []
  try {
    if (post.mediaType === 'images') {
      const files = (post.imageFiles || []).slice(0, MAX_IMAGES)
      for (let i = 0; i < files.length; i++) {
        onProgress(`Uploading photo ${i + 1} of ${files.length}…`)
        const blob = await dataUrlToBlob(await compressImage(files[i], 1400, 0.8))
        const img = await upload(blob, 'jpg', 'image/jpeg')
        images.push(img); uploadedPaths.push(img.path)
      }
    }
    let videoUrl = post.mediaType === 'video' ? String(post.videoUrl || '').trim() : ''
    let videoPath = ''
    if (post.mediaType === 'video' && post.videoFile) {
      if (post.videoFile.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`The video is larger than ${MAX_VIDEO_MB} MB. Upload it to YouTube and paste the link instead.`)
      onProgress('Uploading video…')
      const ext = (post.videoFile.name.split('.').pop() || 'mp4').toLowerCase()
      const v = await upload(post.videoFile, ext, post.videoFile.type || 'video/mp4')
      videoUrl = v.url; videoPath = v.path; uploadedPaths.push(v.path)
    }
    onProgress('Publishing…')
    const { error } = await supabase.from('saccoNews').insert({
      title: post.title.trim(),
      body: String(post.body || '').trim(),
      mediaType: post.mediaType,
      images,
      videoUrl,
      videoPath,
      visibleFrom: post.visibleFrom || new Date().toISOString(),
      visibleUntil: post.visibleUntil || null,
      createdAt: new Date().toISOString(),
    })
    fail(error, 'Could not publish')
  } catch (e) {
    if (uploadedPaths.length) await supabase.storage.from(BUCKET).remove(uploadedPaths).catch(() => {})
    throw e
  }
}

export async function updateNews(id, patch) {
  const { error } = await supabase.from('saccoNews').update(patch).eq('id', id)
  fail(error, 'Could not update the post')
}

export async function deleteNews(post) {
  const paths = [...(post.images || []).map(i => i.path), post.videoPath].filter(Boolean)
  const { error } = await supabase.from('saccoNews').delete().eq('id', post.id)
  fail(error, 'Could not delete the post')
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths).catch(() => {})
}

export function newsStatus(post, now = new Date()) {
  if (new Date(post.visibleFrom) > now) return 'scheduled'
  if (post.visibleUntil && new Date(post.visibleUntil) <= now) return 'expired'
  return 'live'
}

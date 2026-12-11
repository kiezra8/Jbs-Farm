// Website content the admin manages: "Life at the SACCO" (siteMedia) and
// "About the SACCO" leaders. Tables + bucket: supabase/site_content_schema.sql
import { supabase } from '../services/supabaseClient'
import { compressImage } from './imageUtils'

const BUCKET = 'site-media'
export const MAX_VIDEO_MB = 50

export const LEADER_ROLES = [
  { role: 'chairman', label: 'Chairman' },
  { role: 'manager', label: 'Manager' },
  { role: 'secretary', label: 'Secretary' },
]

function fail(error, fallback) {
  if (!error) return
  console.warn('[site content]', error)
  const missing = error.code === 'PGRST205' || /schema cache|does not exist|Bucket not found/i.test(error.message || '')
  throw new Error(missing ? 'Website content is not set up yet: run supabase/site_content_schema.sql in Supabase.' : (error.message || fallback))
}

async function uploadFile(fileOrBlob, folder, ext, contentType) {
  const path = `${folder}/${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, fileOrBlob, { contentType, upsert: false })
  fail(error, 'Upload failed')
  return { url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, path }
}

async function uploadPhoto(file, folder, maxSize = 1600) {
  const blob = await (await fetch(await compressImage(file, maxSize, 0.82))).blob()
  return uploadFile(blob, folder, 'jpg', 'image/jpeg')
}

async function removeFiles(paths) {
  const list = paths.filter(Boolean)
  if (list.length) await supabase.storage.from(BUCKET).remove(list).catch(() => {})
}

// ─── Life at the SACCO ───────────────────────────────────────
export async function listSiteMedia() {
  const { data, error } = await supabase.from('siteMedia').select('*').order('createdAt', { ascending: false })
  fail(error, 'Could not load items')
  return data || []
}

/**
 * item: { type: 'video'|'image'|'activity', title, description, eventDate,
 *         videoUrl, videoFile, imageFiles: File[] (several photos → one item each) }
 */
export async function addSiteMedia(item, onProgress = () => {}) {
  const base = {
    type: item.type,
    title: item.title.trim(),
    description: String(item.description || '').trim(),
    eventDate: item.eventDate || null,
  }
  const rows = []
  const uploaded = []
  try {
    if (item.type === 'image') {
      const files = item.imageFiles || []
      for (let i = 0; i < files.length; i++) {
        onProgress(`Uploading photo ${i + 1} of ${files.length}…`)
        const f = await uploadPhoto(files[i], 'images')
        uploaded.push(f.path)
        rows.push({ ...base, url: f.url, path: f.path })
      }
    } else if (item.type === 'video') {
      if (item.videoFile) {
        if (item.videoFile.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`The video is larger than ${MAX_VIDEO_MB} MB. Upload it to YouTube and paste the link instead.`)
        onProgress('Uploading video…')
        const ext = (item.videoFile.name.split('.').pop() || 'mp4').toLowerCase()
        const f = await uploadFile(item.videoFile, 'videos', ext, item.videoFile.type || 'video/mp4')
        uploaded.push(f.path)
        rows.push({ ...base, url: f.url, path: f.path })
      } else {
        rows.push({ ...base, url: String(item.videoUrl || '').trim(), path: '' })
      }
    } else {
      const photo = item.imageFiles?.[0]
      if (photo) {
        onProgress('Uploading photo…')
        const f = await uploadPhoto(photo, 'activities')
        uploaded.push(f.path)
        rows.push({ ...base, url: f.url, path: f.path })
      } else rows.push({ ...base, url: '', path: '' })
    }
    onProgress('Publishing…')
    const now = Date.now()
    const { error } = await supabase.from('siteMedia').insert(rows.map((r, i) => ({ ...r, createdAt: new Date(now - i).toISOString() })))
    fail(error, 'Could not publish')
  } catch (e) {
    await removeFiles(uploaded)
    throw e
  }
}

export async function updateSiteMedia(id, patch) {
  const { error } = await supabase.from('siteMedia').update(patch).eq('id', id)
  fail(error, 'Could not save the changes')
}

export async function deleteSiteMedia(item) {
  const { error } = await supabase.from('siteMedia').delete().eq('id', item.id)
  fail(error, 'Could not delete the item')
  await removeFiles([item.path])
}

// ─── About the SACCO: leaders ────────────────────────────────
export async function listLeaders() {
  const { data, error } = await supabase.from('saccoLeaders').select('*')
  if (error) { console.warn('[site content]', error); return [] }
  return LEADER_ROLES.map(r => ({ ...r, ...(data || []).find(d => d.role === r.role) })).filter(Boolean)
}

/** leader: { role, name, message, photoFile?, removePhoto? }, previous: current saved row */
export async function saveLeader(leader, previous = {}) {
  let photoUrl = previous.photoUrl || ''
  let photoPath = previous.photoPath || ''
  let newPath = ''
  if (leader.photoFile) {
    const f = await uploadPhoto(leader.photoFile, 'leaders', 900)
    photoUrl = f.url; photoPath = f.path; newPath = f.path
  } else if (leader.removePhoto) {
    photoUrl = ''; photoPath = ''
  }
  const { error } = await supabase.from('saccoLeaders').upsert({
    role: leader.role,
    name: String(leader.name || '').trim(),
    message: String(leader.message || '').trim(),
    photoUrl, photoPath,
    updatedAt: new Date().toISOString(),
  }, { onConflict: 'role' })
  if (error) { await removeFiles([newPath]); fail(error, 'Could not save') }
  if ((leader.photoFile || leader.removePhoto) && previous.photoPath) await removeFiles([previous.photoPath])
}

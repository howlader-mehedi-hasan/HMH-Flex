import { google } from "googleapis";

export function oauthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI,
  );
}

export function drive() {
  const auth = oauthClient();
  auth.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN });
  return { drive: google.drive({ version: "v3", auth }), auth };
}

export async function listFolder(folderId = process.env.DRIVE_ROOT_FOLDER_ID || "root") {
  const { drive: d } = drive();
  const res = await d.files.list({
    q: `'${folderId.replace(/'/g, "")}' in parents and trashed=false and (mimeType contains 'video/' or mimeType='application/vnd.google-apps.folder')`,
    fields: "files(id,name,mimeType,size,thumbnailLink,videoMediaMetadata)",
    orderBy: "folder,name",
    pageSize: 200,
  });
  return res.data.files ?? [];
}

export async function folderName(id: string) {
  const { drive: d } = drive();
  const r = await d.files.get({ fileId: id, fields: "name" });
  return r.data.name ?? "";
}

export async function fileInfo(id: string) {
  const { drive: d } = drive();
  const r = await d.files.get({ fileId: id, fields: "id,name,mimeType,parents" });
  return r.data;
}

export const isFolder = (m?: string | null) => m === "application/vnd.google-apps.folder";
export const clean = (n: string) => n.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[._]/g, " ");

export async function listSubtitles(folderId: string) {
  const { drive: d } = drive();
  const res = await d.files.list({
    q: `'${folderId.replace(/'/g, "")}' in parents and trashed=false and (name contains '.srt' or name contains '.vtt')`,
    fields: "files(id,name)",
    orderBy: "name",
    pageSize: 50,
  });
  return (res.data.files ?? []).filter((f) => /\.(srt|vtt)$/i.test(f.name ?? ""));
}

export async function getDriveQuota() {
  const { drive: d } = drive();
  const res = await d.about.get({ fields: "storageQuota" });
  const q = res.data.storageQuota;
  return {
    limit: Number(q?.limit || 0),
    usage: Number(q?.usage || 0),
    usageInDrive: Number(q?.usageInDrive || 0),
    usageInDriveTrash: Number(q?.usageInDriveTrash || 0),
  };
}

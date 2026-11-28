import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export function safeFileName(value: string, extension: string) {
  const base = value.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').replace(/[^\p{L}\p{N}._-]/gu, '').replace(/-+/g, '-').slice(0, 80);
  return `${base || 'ilmai-export'}.${extension.replace(/^\./, '')}`;
}

export async function shareBytes(bytes: Uint8Array, filename: string, mimeType: string) {
  const file = new File(Paths.cache, safeFileName(filename.replace(/\.[^.]+$/, ''), filename.split('.').pop() || 'bin'));
  file.create({ overwrite: true });
  file.write(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
  return file.uri;
}

export async function shareRemoteFile(url: string, filename: string, mimeType: string) {
  const file = await File.downloadFileAsync(url, Paths.cache, { idempotent: true });
  if (!file.exists || !file.size) throw new Error('The download was empty. Please try again.');
  if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
  return file.uri;
}

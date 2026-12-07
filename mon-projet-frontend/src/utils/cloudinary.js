// Appends Cloudinary delivery transforms (auto format/quality + resize) to an
// existing Cloudinary URL so the CDN serves an appropriately sized asset
// instead of the original upload.
export function optimizeCloudinaryUrl(url, { width, height, crop = 'fill' } = {}) {
  if (!url || !url.includes('/upload/')) return url;

  const transforms = ['q_auto', 'f_auto'];
  if (width) transforms.push(`w_${width}`);
  if (height) transforms.push(`h_${height}`);
  if (width && height) transforms.push(`c_${crop}`);

  return url.replace('/upload/', `/upload/${transforms.join(',')}/`);
}

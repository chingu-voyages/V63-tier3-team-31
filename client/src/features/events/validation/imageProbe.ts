export const NOT_AN_IMAGE_MESSAGE =
  "This link doesn't load an image. Use a direct link to an image file (e.g. ending in .jpg or .png), not a web page.";

/**
 * Whether the browser can load `url` as an image. A link to a web page fails.
 * Resolves true after `timeoutMs` so a slow image host never blocks the form.
 */
export function canLoadImage(url: string, timeoutMs = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    const timer = setTimeout(() => resolve(true), timeoutMs);
    image.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    image.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    image.src = url;
  });
}

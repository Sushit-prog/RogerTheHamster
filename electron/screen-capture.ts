import { desktopCapturer } from 'electron';

export async function captureScreen(): Promise<string> {
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: 1920, height: 1080 },
  });

  if (sources.length === 0) throw new Error('No screen sources found');

  const source = sources[0];
  const pngBuffer = source.thumbnail.toPNG();
  return pngBuffer.toString('base64');
}

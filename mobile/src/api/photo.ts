import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export type Photo = Blob | File;

/** Réduit la photo (le service refuse plus de 5 Mo) et la prépare pour un envoi multipart. */
export async function preparePhoto(uri: string): Promise<Photo> {
  const context = ImageManipulator.manipulate(uri).resize({ width: 960 });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: 0.9, format: SaveFormat.JPEG });
  return new File(saved.uri);
}

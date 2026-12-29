import RNFS from 'react-native-fs';

/** Where a picture of the diary is, for an Image. The folder is PhotoFiles.kt's; data/photos.ts fills it. */
export const photoUri = (name: string): string => `file://${RNFS.DocumentDirectoryPath}/diary/${name}`;

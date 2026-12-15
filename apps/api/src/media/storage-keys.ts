export const PROCESSED_DIRECTORY = 'products/';
export const ORIGINALS_DIRECTORY = 'originals/';
export const SHORT_ID_BYTES = 4;
export const SHORT_ID_LENGTH = SHORT_ID_BYTES * 2;

export const STORAGE_PREFIX_REGEX = new RegExp( `^${ PROCESSED_DIRECTORY }[a-z0-9-]+-[a-f0-9]{${ SHORT_ID_LENGTH }}$` );
export const ORIGINAL_KEY_REGEX = new RegExp( `^${ ORIGINALS_DIRECTORY }[0-9a-f-]{36}\\.[a-z0-9]{2,5}$` );

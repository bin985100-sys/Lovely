/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface ParsedMetadata {
  title: string;
  artist: string;
  coverBase64: string | null;
}

/**
 * decodes a text buffer based on of the specified ID3 encoding identifier
 */
function decodeText(buffer: Uint8Array, encoding: number): string {
  try {
    if (encoding === 0 || encoding === 3) {
      // ISO-8859-1 or UTF-8
      const decoder = new TextDecoder(encoding === 0 ? 'windows-1251' : 'utf-8');
      return decoder.decode(buffer).trim().replace(/\0/g, '');
    } else if (encoding === 1 || encoding === 2) {
      // UTF-16 with or without BOM
      const decoder = new TextDecoder('utf-16');
      return decoder.decode(buffer).trim().replace(/\0/g, '');
    }
    return new TextDecoder('utf-8').decode(buffer).trim().replace(/\0/g, '');
  } catch (e) {
    return '';
  }
}

/**
 * Parses ID3v2 metadata from an audio file blob
 */
export async function parseAudioMetadata(file: File): Promise<ParsedMetadata> {
  const result: ParsedMetadata = {
    title: file.name.replace(/\.[^/.]+$/, ""),
    artist: "Неизвестный исполнитель",
    coverBase64: null,
  };

  try {
    // We only need the first 1MB of the file for ID3 metadata headers
    const headerSlice = file.slice(0, 1024 * 1024);
    const arrayBuffer = await headerSlice.arrayBuffer();
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);

    // Check ID3 header ("ID3")
    if (
      bytes[0] !== 0x49 || // I
      bytes[1] !== 0x44 || // D
      bytes[2] !== 0x33 // 3
    ) {
      return result; // No ID3v2 tag found
    }

    const majorVersion = bytes[3];
    if (majorVersion < 2 || majorVersion > 4) {
      return result; // Unsupported ID3 version
    }

    // Parse Tag Size (Syncsafe integer, 4 bytes, 7 bits each)
    const tagSize =
      ((bytes[6] & 0x7f) << 21) |
      ((bytes[7] & 0x7f) << 14) |
      ((bytes[8] & 0x7f) << 7) |
      (bytes[9] & 0x7f);

    let offset = 10;
    const end = Math.min(tagSize + 10, bytes.length);

    while (offset < end - 10) {
      // Read Frame ID
      let frameId = '';
      let frameSize = 0;

      if (majorVersion === 2) {
        // ID3v2.2 uses 3-character frame IDs and 3-byte size
        frameId = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2]);
        frameSize = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
        offset += 6;
      } else {
        // ID3v2.3 & v2.4 use 4-character frame IDs and 4-byte size
        frameId = String.fromCharCode(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3]
        );

        if (majorVersion === 4) {
          // ID3v2.4 uses syncsafe integer for frame size too
          frameSize =
            ((bytes[offset + 4] & 0x7f) << 21) |
            ((bytes[offset + 5] & 0x7f) << 14) |
            ((bytes[offset + 6] & 0x7f) << 7) |
            (bytes[offset + 7] & 0x7f);
        } else {
          // ID3v2.3 uses regular 32-bit integer
          frameSize = view.getUint32(offset + 4, false);
        }
        offset += 10;
      }

      if (!frameId || frameId.trim() === '' || frameSize <= 0 || offset + frameSize > bytes.length) {
        break;
      }

      const frameData = bytes.slice(offset, offset + frameSize);

      if (frameId === 'TIT2' || frameId === 'TT2') {
        // Title frame
        const encoding = frameData[0];
        const content = frameData.slice(1);
        const titleStr = decodeText(content, encoding);
        if (titleStr) result.title = titleStr;
      } else if (frameId === 'TPE1' || frameId === 'TP1') {
        // Artist frame
        const encoding = frameData[0];
        const content = frameData.slice(1);
        const artistStr = decodeText(content, encoding);
        if (artistStr) result.artist = artistStr;
      } else if (frameId === 'APIC' || frameId === 'PIC') {
        // Attached Picture frame
        try {
          if (frameId === 'APIC') {
            const encoding = frameData[0];
            
            // MIME type is null terminated string starting at index 1
            let mimeEnd = 1;
            while (mimeEnd < frameData.length && frameData[mimeEnd] !== 0) {
              mimeEnd++;
            }
            
            // Parse picture type (1 byte, usually Front Cover)
            const pictureTypeOffset = mimeEnd + 1;
            
            // Description is null terminated starting at pictureTypeOffset + 1
            let descEnd = pictureTypeOffset + 1;
            if (encoding === 1 || encoding === 2) {
              // UTF-16 description (null is denoted by double zero in matching alignment)
              while (descEnd < frameData.length - 1 && !(frameData[descEnd] === 0 && frameData[descEnd + 1] === 0)) {
                descEnd += 2;
              }
              descEnd += 2; // skip double null
            } else {
              // UTF-8 or ASCII description
              while (descEnd < frameData.length && frameData[descEnd] !== 0) {
                descEnd++;
              }
              descEnd++; // skip null
            }

            const imgData = frameData.slice(descEnd);
            if (imgData.length > 0) {
              const mime = new TextDecoder('ascii').decode(frameData.slice(1, mimeEnd)) || 'image/jpeg';
              const base64 = await uint8ArrayToBase64(imgData, mime);
              result.coverBase64 = base64;
            }
          } else {
            // ID3v2.2 Picture frame
            const encoding = frameData[0];
            const format = String.fromCharCode(frameData[1], frameData[2], frameData[3]).toLowerCase();
            const mime = format === 'png' ? 'image/png' : 'image/jpeg';
            
            let descEnd = 5;
            while (descEnd < frameData.length && frameData[descEnd] !== 0) {
              descEnd++;
            }
            descEnd++;

            const imgData = frameData.slice(descEnd);
            if (imgData.length > 0) {
              const base64 = await uint8ArrayToBase64(imgData, mime);
              result.coverBase64 = base64;
            }
          }
        } catch (e) {
          console.error("Failed to parse album art frame: ", e);
        }
      }

      offset += frameSize;
    }
  } catch (error) {
    console.error("ID3 Parsing error: ", error);
  }

  return result;
}

/**
 * Converts a Uint8Array into a Base64 data URL
 */
function uint8ArrayToBase64(bytes: Uint8Array, mimeType: string): Promise<string> {
  return new Promise((resolve) => {
    const blob = new Blob([bytes], { type: mimeType });
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(reader.result as string);
    };
    reader.readAsDataURL(blob);
  });
}

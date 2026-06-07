/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Track {
  id?: number;
  title: string;
  artist: string;
  coverBase64: string | null;
  fileBlob: Blob; // We use fileBlob instead of raw File to avoid structure clone errors in sandboxed iframes
  fileName: string;
}

export interface Album {
  id?: number;
  title: string;
  coverBase64: string | null;
  trackIds: number[];
}

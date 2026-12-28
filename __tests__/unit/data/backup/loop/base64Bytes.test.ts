/** Base64 to bytes, as a file picked on the phone comes. */
import {bytesOfBase64} from '../../../../../src/data/backup/loop/base64Bytes';

it('gives the bytes back at every length, whatever stands between the digits', () => {
  for (let length = 0; length < 20; length++) {
    const bytes = Uint8Array.from({length}, (_, i) => (i * 97 + 251) % 256);
    const base64 = Buffer.from(bytes).toString('base64');
    expect([...bytesOfBase64(base64)]).toEqual([...bytes]);
    expect([...bytesOfBase64(base64.replace(/(.{4})/g, '$1\n'))]).toEqual([...bytes]);
  }
});

it('leaves out what is no base64 at all', () => {
  expect([...bytesOfBase64('é!A–Q=')]).toEqual([1]);
});

import { describe, expect, it } from 'vitest';
import { imageInfo } from './images';

/** A JPEG's parts up to the one that says how large it is, each after its mark. */
const jpeg = (...before: number[]) => new Uint8Array([0xff, 0xd8, ...before, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x0b, 0xd0, 0x0f, 0xc0, 0x03, ...new Array<number>(20).fill(0)]);

describe('how large a picture is', () => {
  it('is found in a JPEG whose marks have bytes of filling before them, as some cameras write', () => {
    expect(imageInfo(jpeg())).toMatchObject({ width: 4032, height: 3024 });
    expect(imageInfo(jpeg(0xff, 0xe0, 0x00, 0x04, 0x01, 0x02, 0xff, 0xff, 0xff))).toMatchObject({ width: 4032, height: 3024 });
  });

  it('is not made up where a file breaks off', () => {
    expect(imageInfo(jpeg().subarray(0, 6))).toBeNull();
    expect(imageInfo(new Uint8Array([0xff, 0xd8, ...new Array<number>(5000).fill(0xff)]))).toBeNull();
  });
});

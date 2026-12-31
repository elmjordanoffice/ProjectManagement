/** The store of this device that answers at once: on the web the browser's own, which every tab reads. Where there is none, what is kept is held in memory. The phones' is `device.native.ts`. */
export type Device = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

export const device: Device | null = typeof localStorage === 'undefined' ? null : localStorage;

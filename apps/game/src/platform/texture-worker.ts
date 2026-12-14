import { textureData } from './texture-data';

// Transfer the six buffers (24 MiB) without a second copy on the main thread.
const data = textureData();
const { noise, field } = data.clouds;
const { dye, relief, packet, packetRelief } = data.linen;
self.postMessage(data, {
  transfer: [
    noise.buffer,
    field.buffer,
    dye.buffer,
    relief.buffer,
    packet.buffer,
    packetRelief.buffer,
  ],
});

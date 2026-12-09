import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import fs from 'node:fs';
const [out, voice] = process.argv.slice(2);
const L = [
 ['4n', 'Com o que eu mais curto: zumbi e idle!', { rate: '+14%', pitch: '+6%', volume: '+10%' }],
 ['5n', 'Aqui você gerencia, e o seu squad joga até quando você tá offline. Feito pra quem estuda e trabalha, igual eu.', { rate: '+14%', pitch: '+3%' }],
];
for (const [n, t, o] of L) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(t, o);
  const f = fs.createWriteStream(`${out}/${n}.mp3`);
  await new Promise((res, rej) => { audioStream.pipe(f); audioStream.on('end', res); audioStream.on('error', rej); });
  tts.close(); console.log('ok', n);
}

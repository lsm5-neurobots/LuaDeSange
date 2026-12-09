// node ttsj.mjs <out> <voz> <linhas.json>  linhas: [[nome, texto, {rate,pitch,volume}]]
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import fs from 'node:fs';
const [out, voice, file] = process.argv.slice(2);
for (const [n, t, o] of JSON.parse(fs.readFileSync(file, 'utf8'))) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(t, o);
  const f = fs.createWriteStream(`${out}/${n}.mp3`);
  await new Promise((res, rej) => { audioStream.pipe(f); audioStream.on('end', res); audioStream.on('error', rej); });
  tts.close(); console.log('ok', n);
}

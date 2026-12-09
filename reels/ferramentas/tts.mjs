import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import fs from 'node:fs';
const out = process.argv[2], voice = process.argv[3];
const L = [
 'Tô fazendo um jogo inteiro só no vibe code.',
 'O nome dele é Lua de Sangue.',
 'Os jogos de navegador voltaram com tudo... então decidi fazer o meu.',
 'Com o que eu mais curto: zumbi.',
 'Mas idle. Eu estudo, trabalho, e sei que muita gente não tem horas pra jogar só pra ver progresso. Aqui, seu squad luta até com você offline.',
 'E com um toque bem nosso: zumbis e lugares que você vai reconhecer... mas isso eu mostro nos próximos vídeos.',
 'Assim nasceu o Lua de Sangue.',
 'Comenta aí: qual mecânica você quer ver primeiro?',
];
for (let i = 0; i < L.length; i++) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(L[i], { rate: '+12%' });
  const f = fs.createWriteStream(`${out}/${i + 1}.mp3`);
  await new Promise((res, rej) => { audioStream.pipe(f); audioStream.on('end', res); audioStream.on('error', rej); });
  tts.close();
  console.log('ok', i + 1);
}

import type { APIRoute, GetStaticPaths } from 'astro';
import { t } from '../../../i18n';
import { buildVtt } from '../../../spaces/captions';
import { getScenes } from '../../../spaces/scenes';
import type { SpaceScene } from '../../../spaces/types';

/** WebVTT captions per scene and language: /spaces/captions/<slug>.<lang>.vtt */
export const getStaticPaths: GetStaticPaths = async () => {
  const scenes = await getScenes();
  return scenes.flatMap((scene) =>
    (['en', 'es'] as const).map((lang) => ({ params: { file: `${scene.slug}.${lang}.vtt` }, props: { scene, lang } })),
  );
};

export const GET: APIRoute = ({ props }) => {
  const { scene, lang } = props as { scene: SpaceScene; lang: 'en' | 'es' };
  const dict = t(lang);
  const words = { ...dict.spacesPage.caption, noteNames: dict.story.keyboard.noteNames };
  const body = buildVtt(scene.events, lang, words, scene.meta.initialView.yaw);
  return new Response(body, { headers: { 'Content-Type': 'text/vtt; charset=utf-8' } });
};

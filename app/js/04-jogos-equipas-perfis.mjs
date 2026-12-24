// handball_muse entrada de dominio (equipas, perfil): etapa 4.
// So importa os submodulos pequenos na ordem original e regista a API
// publica historica; implementacao vive nos submodulos, sem globals cruzados.
import { registerModule } from "./contexto.mjs?v=v8.97.0";
import { renderGames, renderTimers, nomeCurto, fotoHtml } from "./04a-jogos.mjs?v=v8.97.0";
import { fecharPerfil, abrirOverlayPerfil, abrirPerfilJogadora } from "./04b-perfil-atleta.mjs?v=v8.97.0";
import { abrirPerfilEquipa } from "./04c-perfil-equipa.mjs?v=v8.97.0";
import { ratingOf, ratingHtml, vsBarHtml, abrirJogo } from "./04d-jogo-terminado.mjs?v=v8.97.0";
export const api = registerModule("04-jogos-equipas-perfis.mjs", { renderGames, renderTimers, nomeCurto, fotoHtml, fecharPerfil, abrirOverlayPerfil, abrirPerfilJogadora, abrirPerfilEquipa, ratingOf, ratingHtml, vsBarHtml, abrirJogo }, "equipas");
export { renderGames, renderTimers, nomeCurto, fotoHtml, fecharPerfil, abrirOverlayPerfil, abrirPerfilJogadora, abrirPerfilEquipa, ratingOf, ratingHtml, vsBarHtml, abrirJogo };

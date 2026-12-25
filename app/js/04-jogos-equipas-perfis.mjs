// handball_muse entrada historica pequena (bloco C): submodulos
// implementam e registam; aqui fica so o subconjunto historico.
import { registerEntry } from "./contexto.mjs?v=v8.123.0";
import { api as api0 } from "./04a-jogos.mjs?v=v8.123.0";
import { api as api1 } from "./04b-perfil-atleta.mjs?v=v8.123.0";
import { api as api2 } from "./04c-perfil-equipa.mjs?v=v8.123.0";
import { api as api3 } from "./04d-jogo-terminado.mjs?v=v8.123.0";
export const api = registerEntry("04-jogos-equipas-perfis.mjs", "equipas", [api0, api1, api2, api3],
  "renderGames renderTimers nomeCurto fotoHtml fecharPerfil abrirOverlayPerfil abrirPerfilJogadora abrirPerfilEquipa ratingOf ratingHtml vsBarHtml abrirJogo");

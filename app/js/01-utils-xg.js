// handball_muse modulo 01-utils-xg.js - Constantes, utilidades e tabela xGolo.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
"use strict";
const APP_VERSION="v5.7.0";
const EMPTY_ROSTERS = () => ({MinhaEquipa:[], "Adversário":[]});
const RESULTS = ["Golo","Defesa","Fora / Poste","Perda Bola","Falha Técnica","Falta Sofrida","Roubo Sofrido","Bloco","Roubo Feito","7m","Exclusão 2'","Time-out","Desqualificação"];
const SHOT_RESULTS = ["Golo","Defesa","Fora / Poste"];
const SITUACOES = ["Igualdade","Superioridade","Inferioridade","7x6"];
const XG = {"CA":0.838,"Pivot Centro":0.833,"7m":0.740,"BA":0.654,"Penetração Dir":0.635,"6m Dir":0.635,
  "Penetração Esq":0.583,"6m Esq":0.583,"Ponta Esq":0.577,"Penetração Centro":0.544,"6m Centro":0.544,
  "Pivot Esq":0.500,"Ponta Dir":0.427,"9m Centro":0.411,"9m Dir":0.250,"9m Esq":0.214,"Pivot Dir":0.950};
const ZONES = [
  ["Ponta Esq","Ponta","Esq",10,10,100,80],["Penetração Esq","Penetração","Esq",120,10,115,80],
  ["Penetração Centro","Penetração","Centro",245,10,110,80],["Penetração Dir","Penetração","Dir",365,10,115,80],
  ["Ponta Dir","Ponta","Dir",490,10,100,80],
  ["Pivot Esq","Pivot","Esq",120,100,115,80],["Pivot Centro","Pivot","Centro",245,100,110,80],
  ["Pivot Dir","Pivot","Dir",365,100,115,80],
  ["6mt Esq","6m","Esq",120,190,115,80],["6mt Centro","6m","Centro",245,190,110,80],
  ["6mt Dir","6m","Dir",365,190,115,80],
  ["9mt Esq","9m","Esq",120,280,115,80],["9mt Centro","9m","Centro",245,280,110,80],
  ["9mt Dir","9m","Dir",365,280,115,80]
];
const SPECIAL = ["CA 1ª","CA 2ª","CA 3ª","7m","BA"];
const SISTEMAS = ["6-0","5-1","3-2-1","4-2","Individual","Outra"];

// Regra do André: nomes de jogadoras nunca levam acentos nem letras especiais,
// para os ficheiros criados não terem erros nos nomes.
const semAcentos = txt => (txt||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .replace(/[^A-Za-z0-9 .'-]/g,"").replace(/\s+/g," ").trim();
const seasonOf = date => { const d=new Date((date||new Date().toISOString().slice(0,10))+"T12:00:00");
  const y=d.getFullYear(), start=d.getMonth()>=6?y:y-1; return start+"-"+String(start+1).slice(2); };
const COMPETITIONS = {};
const slugId = txt => semAcentos(txt||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

// Posses ligadas vivem no modulo encapsulado 12-etapa4-posses.js.

const escHtml = txt => String(txt??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

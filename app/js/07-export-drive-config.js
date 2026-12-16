// handball_muse modulo 07-export-drive-config.js - Exportacao CSV/JSON e configuracao Drive guardada no aparelho.
// Script classico: partilha globais, ordem de carregamento deterministica em index.html.
"use strict";
function download(name, content, type){
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content],{type})); a.download = name; a.click(); }
const gameFileBase = () => "muse_andebol_"+game.date+"_"+semAcentos(game.name).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function csvContent(g){ g=g||game;
  const head = "segundos,minuto,parte,equipa,numero,cipa,jogadora,resultado,tipo,zona,zona_baliza,jogada,situacao,sistema_defensivo,gr_minha_equipa,gr_adversario,xg\n";
  const body = g.events.map(e => [e.t,Math.floor(e.t/60),e.parte??"",e.equipa,e.numero??"",e.cipa??"",e.jogadora??"",
    e.resultado,e.tipo??"",e.zona??"",e.zonaBaliza??"",e.jogada??"",e.situacao,e.sistemaDefensivo??"",e.gr??"",e.grAdv??"",xgOf(e)??""].join(",")).join("\n");
  return head+body;
}
const jsonContent = g => { g=g||game; return JSON.stringify(Object.assign({},g,{
  _meta:{fonteCanonica:"handballmuse/00 - Base de Dados/handball_muse_base_dados.json",
    derivadoEm:new Date().toISOString(), revisaoBase:driveConfig.lastRevision||null,
    caminhoDrive:"handballmuse/"+driveGamePath(g).join("/")}
}),null,2); };
$("exportBtn").onclick = () => download(gameFileBase()+".csv", csvContent(), "text/csv");
$("jsonBtn").onclick = () => download(gameFileBase()+".json", jsonContent(), "application/json");

// Google Drive: OAuth no browser (drive.file), sem segredos na app publicada.
// A pasta raiz handballmuse é autorizada uma vez no Google Picker; a app cria a estrutura.
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
let driveConfig = {};
try { driveConfig = JSON.parse(localStorage.getItem("muse_andebol_drive_v1") || "{}"); } catch(e) { driveConfig = {}; }
let driveToken = null, driveTokenExpiry = 0;
const DRIVE_DATABASE_NAME = "handball_muse_base_dados.json";
const DRIVE_FAP_NAME = "handball_muse_fap.json";
let driveSyncPromise = null, driveSyncTimer = null;
if(driveConfig.database===undefined) driveConfig.database = true;
if(!driveConfig.folderIds) driveConfig.folderIds = {};
const driveStatus = msg => { $("driveStatus").textContent = msg; };
function saveDriveConfig(){
  localStorage.setItem("muse_andebol_drive_v1", JSON.stringify(driveConfig));
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMANDES_C3, construireTrame, demanderLignes, demanderParametres, lireConfiguration, lireLignes, lireParametres, lireSession, lireTrame, REPONSE_C3_OK } from "./protocole-c3.ts";

const octets = (texte: string) => [...texte].map((caractere) => caractere.charCodeAt(0));
const hexa = (texte: string) => Uint8Array.from(texte.match(/../g) ?? [], (paire) => parseInt(paire, 16));
const CONFIGURATION = Uint8Array.from([0, 0, 0, 0, ...octets("user=1,UID=i1,Pin=s2,CardNo=s5\ntransaction=27,index=i1,Cardno=s2,Pin=s3,Verified=i4,DoorID=i5,EventType=i6,InOutState=i7,Time_second=i8\r\n")]);

test("une trame construite se relit ; abîmée ou étrangère, elle est refusée", () => {
  const trame = construireTrame(REPONSE_C3_OK, [1, 2, 3], null);
  assert.deepEqual(lireTrame(trame), { commande: REPONSE_C3_OK, contenu: Uint8Array.from([1, 2, 3]) });
  assert.equal(lireTrame(trame.subarray(0, 6)), "incomplet");
  assert.equal(lireTrame(new Uint8Array()), "incomplet");
  assert.equal(lireTrame(trame.map((octet, rang) => (rang === 6 ? 9 : octet))), null);
  assert.equal(lireTrame(Uint8Array.from([0x50, 0x50])), null);
});

test("la session et le numéro de requête précèdent les données", () => {
  assert.deepEqual(lireSession(Uint8Array.from([0x34, 0x12, 0, 0])), { numero: 0x1234, requete: 0xfefe });
  const trame = lireTrame(construireTrame(COMMANDES_C3.lire, [7], { numero: 0x1234, requete: 2 }));
  assert.ok(trame && trame !== "incomplet");
  assert.deepEqual([...trame.contenu], [0x34, 0x12, 2, 0, 7]);
});

test("demande seulement les champs choisis", () => {
  const tables = lireConfiguration(CONFIGURATION);
  const transaction = tables.get("transaction");
  assert.ok(transaction);
  assert.deepEqual(demanderLignes(transaction, ["pin", "verified", "eventtype", "time_second"]), [27, 4, 3, 4, 6, 8, 0, 0]);
  assert.equal(demanderLignes(transaction, ["pin", "inconnu"]), null);
});

test("lit les lignes d'une vraie réponse de la F22", () => {
  const table = lireConfiguration(CONFIGURATION).get("transaction");
  assert.ok(table);
  const champs = ["pin", "verified", "eventtype", "time_second"];
  assert.deepEqual(lireLignes(hexa("050b02001b0403040608013001c801ce044f3177330131010101030452317733"), table, champs), [
    { pin: "0", verified: "200", eventtype: "206", time_second: "863449423" },
    { pin: "1", verified: "1", eventtype: "3", time_second: "863449426" },
  ]);
  assert.deepEqual(lireLignes(hexa("050b0000"), table, champs), []);
  assert.equal(lireLignes(hexa("050b02001b04030406080130"), table, champs), null);
  assert.equal(lireLignes(hexa("050b020099040304060801"), table, champs), null);
});

test("lit l'identité donnée par la F22 (numéro de série, nom, version)", () => {
  assert.deepEqual(demanderParametres(["~SerialNumber", "FirmVer"]), octets("~SerialNumber,FirmVer"));
  const reponse = Uint8Array.from([0, 0, 0, 0, ...octets("~SerialNumber=JJA1262000399,~DeviceName=F22,FirmVer=Ver 8.0.4.3-20240116,IPAddress=")]);
  assert.deepEqual(Object.fromEntries(lireParametres(reponse)), { serialnumber: "JJA1262000399", devicename: "F22", firmver: "Ver 8.0.4.3-20240116" });
});

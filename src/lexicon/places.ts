import { PACK_PLACES } from "../countries/index.ts";

// Spanish places whose names look like a person's ("Santiago de Compostela", "Vitoria", "Elche"),
// plus provinces, regions and big towns, so a capitalised place is not taken for a name. Lower
// case, without accents, separated by commas.

const PLACES = `
a coruna, la coruna, alava, araba, albacete, alicante, alacant, almeria, asturias, avila, badajoz,
baleares, illes balears, barcelona, bizkaia, vizcaya, burgos, caceres, cadiz, cantabria, castellon,
ciudad real, cordoba, cuenca, gipuzkoa, guipuzcoa, girona, gerona, granada, guadalajara, huelva,
huesca, jaen, la rioja, las palmas, leon, lleida, lerida, lugo, madrid, malaga, murcia, navarra,
ourense, orense, palencia, pontevedra, salamanca, santa cruz de tenerife, segovia, sevilla, soria,
tarragona, teruel, toledo, valencia, valladolid, zamora, zaragoza, ceuta, melilla,
santiago de compostela, santiago, alcala de henares, san sebastian, donostia, vitoria,
vitoria-gasteiz, gasteiz, bilbao, pamplona, iruna, logrono, santander, oviedo, gijon, aviles, vigo,
ferrol, palma, palma de mallorca, ibiza, eivissa, mahon, menorca, las palmas de gran canaria,
santa cruz, la laguna, jerez, jerez de la frontera, el puerto de santa maria, talavera de la reina,
castellon de la plana, elche, alcoy, benidorm, torrevieja, orihuela, cartagena, lorca, marbella,
estepona, fuengirola, torremolinos, algeciras, dos hermanas, mostoles, fuenlabrada, leganes,
getafe, alcorcon, alcobendas, torrejon de ardoz, parla, las rozas, pozuelo de alarcon,
majadahonda, boadilla del monte, badalona, sabadell, terrassa, l'hospitalet, mataro, reus,
sant cugat, manresa, granollers, castelldefels, gandia, sagunto, paterna, torrent, merida,
ponferrada, aranjuez, ubeda, baeza, linares, motril, roquetas de mar, el ejido, ronda, antequera,
utrera, ecija, sanlucar de barrameda, chiclana, irun, getxo, barakaldo, eibar, durango, portugalete,
tudela, calahorra, jaca, calatayud, inca, manacor, lanzarote, fuerteventura, tenerife,
gran canaria, la palma, la gomera, el hierro, mallorca, formentera, andalucia, aragon, canarias,
castilla, castilla y leon, castilla-la mancha, castilla la mancha, cataluna, catalunya,
extremadura, galicia, euskadi, pais vasco, comunidad de madrid, comunidad valenciana,
region de murcia, principado de asturias, espana
`;

// Plus the towns, provinces and regions of every country pack.
export const PLACE_NAMES: ReadonlySet<string> = new Set(
  `${PLACES},${PACK_PLACES}`
    .split(",")
    .map((p) => p.trim().replace(/\s+/gu, " "))
    .filter(Boolean),
);

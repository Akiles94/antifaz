// Given names, surnames and places of Argentina, lower case and without accents. Hand-made, not
// statistical: they cover what is typical of Argentina (many Italian surnames, and Guaraní and
// Basque ones) and are not complete. A full name is also found when it starts with a known given
// name or holds two known surnames, and every later mention is then found by the vault.

export const AR_GIVEN = `
lautaro atilio braian yamil ailen aldana daiana mailen vanina yanina aylen
`;

export const AR_SURNAMES = `
ferreyra maidana gauna insaurralde zalazar palavecino etcheverry kovacevich
esposito ricci greco giordano mancini rizzo lombardi moretti barbieri mariani rinaldi caruso
ferrara galli martinelli coppola marchetti parisi ferraro fabbri valentini messina gatti
pellegrini palumbo morelli silvestri carbone giuliani benedetti barone rossetti caputo montanari
palmieri bernardi ferretti bellini basile donati vitali battaglia sartori costantini milani pagano
ruggiero sorrentino
`;

export const AR_PLACES = `
argentina, buenos aires, provincia de buenos aires, caba, capital federal, ciudad autonoma de
buenos aires, gba, conurbano, catamarca, chaco, chubut, corrientes, entre rios, formosa, jujuy,
la pampa, mendoza, misiones, neuquen, rio negro, salta, san juan, san luis, santa cruz,
santiago del estero, tierra del fuego, tucuman, patagonia, cuyo, noa, nea,
rosario, la plata, mar del plata, bahia blanca, quilmes, lanus, lomas de zamora, moron,
san isidro, tigre, vicente lopez, san martin, tres de febrero, jose c. paz, ituzaingo,
hurlingham, ezeiza, esteban echeverria, almirante brown, berazategui, florencio varela,
san fernando, campana, lujan, junin, pergamino, san nicolas, tandil, olavarria, necochea,
villa gesell, pinamar, rafaela, parana, concordia, gualeguaychu, san salvador de jujuy,
san miguel de tucuman, resistencia, posadas, puerto iguazu, bariloche, san carlos de bariloche,
el bolson, esquel, trelew, puerto madryn, comodoro rivadavia, rio gallegos, el calafate,
ushuaia, rio grande, cipolletti, general roca, villa carlos paz, rio cuarto, villa maria,
san rafael, godoy cruz, lujan de cuyo, maipu, guaymallen, las heras, villa mercedes,
termas de rio hondo, cafayate, tilcara, humahuaca, purmamarca, recoleta, caballito, almagro,
balvanera, villa crespo, villa urquiza, villa devoto, colegiales, chacarita, san telmo,
puerto madero, barracas, la boca, nueva cordoba, alta cordoba
`;

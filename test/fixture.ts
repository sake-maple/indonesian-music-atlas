/** Made-up releases in the dump's XML shape. */
export const artist = (id: number, name: string, role = '', anv = '', tracks = '') =>
  `<artist><id>${id}</id><name>${name}</name><anv>${anv}</anv><join></join><role>${role}</role><tracks>${tracks}</tracks></artist>`;

export const release = (
  id: number,
  labelId: number,
  extra: { title?: string; master?: number; credits?: string; tracks?: string; notes?: string; company?: number } = {},
) =>
  `<release id="${id}" status="Accepted"><artists>${artist(9, 'Band (8)')}</artists><title>${extra.title ?? 'Title &amp; more'}</title>` +
  `<labels><label name="Label" catno="AK-1" id="${labelId}"/></labels><extraartists>${extra.credits ?? ''}</extraartists>` +
  `<formats><format name="CD" qty="1" text=""><descriptions><description>Album</description></descriptions></format></formats>` +
  `<genres><genre>Pop</genre></genres><styles><style>Indie Pop</style></styles><country>Indonesia</country><released>2005-07-00</released>` +
  `<notes>${extra.notes ?? ''}</notes><data_quality>Correct</data_quality>` +
  (extra.master ? `<master_id is_main_release="true">${extra.master}</master_id>` : '') +
  (extra.company
    ? `<companies><company><id>${extra.company}</id><name>Aksara Records</name><entity_type>9</entity_type><entity_type_name>Distributed By</entity_type_name></company><company><id>77</id><name>Studio</name><entity_type>23</entity_type><entity_type_name>Recorded At</entity_type_name></company></companies>`
    : '') +
  `<tracklist>${extra.tracks ?? '<track><position>1</position><title>Satu</title><duration>4:42</duration></track>'}</tracklist></release>`;

export const dump = (...releases: string[]) => `<releases>\n${releases.join('\n')}\n</releases>\n`;

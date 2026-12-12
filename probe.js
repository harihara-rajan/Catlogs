const B = 'https://tamil-ott-catalogs.onrender.com';
(async () => { for (const id of ['UCGyZswzm4G-wEfRQHgMSAuw', 'UCtbo6_eDG7zEtaOtcSltJkA']) { const d = await (await fetch(`${B}/meta/tv/ottnews%3A${id}.json`)).json(); console.log('V', d.meta.name, d.meta.trailerStreams ? 'LIVE ' + d.meta.trailerStreams[0].title.slice(0, 60) : 'not live'); } })();

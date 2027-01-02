(function (global) {
    'use strict';

    // Źródła GeoJSON (EPSG:4326)
    const WOJ_URLS = [
        'https://raw.githubusercontent.com/ppatrzyk/polska-geojson/master/wojewodztwa/wojewodztwa-medium.geojson',
        'https://raw.githubusercontent.com/ppatrzyk/polska-geojson/master/wojewodztwa/wojewodztwa-min.geojson',
        'https://raw.githubusercontent.com/waszkiewiczja/GeoJSON-Polska-Wojewodztwa-Powiaty-Gminy/main/wojewodztwa.json'
    ];
    const POW_URLS = [
        'https://raw.githubusercontent.com/ppatrzyk/polska-geojson/master/powiaty/powiaty-min.geojson',
        'https://raw.githubusercontent.com/waszkiewiczja/GeoJSON-Polska-Wojewodztwa-Powiaty-Gminy/main/powiaty.json'
    ];
    const NEIGHBOR_SOURCES = [
        {
            label: 'Eurostat GISCO 1:10M',
            url: 'https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_10M_2024_4326.geojson'
        },
        {
            label: 'Eurostat GISCO 1:20M',
            url: 'https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_20M_2024_4326.geojson'
        },
        {
            label: 'Natural Earth 1:50M',
            url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson'
        }
    ];

    const STORAGE_KEY = 'mapa_polski_etno_v5';
    const POLAND_BOUNDS = [[48.95, 14.05], [54.92, 24.22]];
    const AUTHOR_CREDIT_PRINT = 'Wykonanie: Łukasz Karpiński';

    // Pary bezpośrednich sąsiadów Polski z trójstykami i zasięgiem rysowania odcinków granic (km)
    const NEIGHBOR_PAIR_SPECS = {
        'CZ-DE': { tripoint: [50.8708, 14.8232], maxKm: 165 },
        'CZ-SK': { tripoint: [49.5174, 18.8509], maxKm: 145 },
        'SK-UA': { tripoint: [49.0882, 22.5656], maxKm: 140 },
        'BY-UA': { tripoint: [51.5082, 23.6219], maxKm: 165 },
        'BY-LT': { tripoint: [53.9561, 23.5150], maxKm: 160 },
        'LT-RU': { tripoint: [54.3635, 22.7921], maxKm: 185 }
    };
    const BALTIC_STATES = new Set(['DE', 'DK', 'SE', 'LT', 'LV', 'EE', 'RU']);

    // Mapa 2 pierwszych cyfr TERYT na nazwę województwa
    const TERYT_TO_WOJ = {
        '02': 'dolnośląskie', '04': 'kujawsko-pomorskie', '06': 'lubelskie', '08': 'lubuskie',
        '10': 'łódzkie', '12': 'małopolskie', '14': 'mazowieckie', '16': 'opolskie',
        '18': 'podkarpackie', '20': 'podlaskie', '22': 'pomorskie', '24': 'śląskie',
        '26': 'świętokrzyskie', '28': 'warmińsko-mazurskie', '30': 'wielkopolskie', '32': 'zachodniopomorskie'
    };

    // Paleta kolorów dla 16 województw (sąsiadujące województwa mają wyraźnie odmienne barwy)
    const WOJ_COLORS = {
        'zachodniopomorskie':  { slug: 'zachodniopomorskie',  color: '#6ea4cc', printColor: '#c4ddf0' },
        'pomorskie':           { slug: 'pomorskie',           color: '#8ec278', printColor: '#d1e9c7' },
        'warmińsko-mazurskie': { slug: 'warminsko_mazurskie', color: '#68b0b8', printColor: '#c3e3e6' },
        'podlaskie':           { slug: 'podlaskie',           color: '#d88c9a', printColor: '#f1cdd4' },
        'lubuskie':            { slug: 'lubuskie',            color: '#e8c96b', printColor: '#f8eac0' },
        'wielkopolskie':       { slug: 'wielkopolskie',       color: '#de8971', printColor: '#f3cbc0' },
        'kujawsko-pomorskie':  { slug: 'kujawsko_pomorskie',  color: '#a894c8', printColor: '#dcd3eb' },
        'mazowieckie':         { slug: 'mazowieckie',         color: '#ebd070', printColor: '#f8ecc2' },
        'dolnośląskie':        { slug: 'dolnoslaskie',        color: '#78b1bd', printColor: '#cae2e8' },
        'opolskie':            { slug: 'opolskie',            color: '#e4cf78', printColor: '#f6ecc5' },
        'łódzkie':             { slug: 'lodzkie',             color: '#76b884', printColor: '#cae6d0' },
        'świętokrzyskie':      { slug: 'swietokrzyskie',      color: '#c784a5', printColor: '#e8cad9' },
        'lubelskie':           { slug: 'lubelskie',           color: '#86bc79', printColor: '#d0e8ca' },
        'śląskie':             { slug: 'slaskie',             color: '#859ec7', printColor: '#cdd9ec' },
        'małopolskie':         { slug: 'malopolskie',         color: '#e6a868', printColor: '#f6d9bc' },
        'podkarpackie':        { slug: 'podkarpackie',        color: '#6ea3b8', printColor: '#c4dce6' }
    };

    const MACROREGIONS = [
        { id: 'pomorze', name: 'Pomorze i Prusy' },
        { id: 'wielkopolska', name: 'Wielkopolska i Kujawy' },
        { id: 'mazowsze', name: 'Mazowsze i Podlasie' },
        { id: 'srodkowa', name: 'Polska Środkowa' },
        { id: 'slask', name: 'Śląsk i Ziemie Zachodnie' },
        { id: 'malopolska', name: 'Małopolska i Podkarpacie' }
    ];

    // 44 regiony podstawowe
    const STD_REGIONS = [
        // Pomorze i Prusy (9)
        { id: 'kaszuby', name: 'Kaszuby', macro: 'pomorze', color: '#4e79a7', printColor: '#b7cde4' },
        { id: 'pomorze_zach', name: 'Pomorze Zachodnie i Środkowe', macro: 'pomorze', color: '#9ecae1', printColor: '#dbeaf4' },
        { id: 'bory_tucholskie', name: 'Bory Tucholskie', macro: 'pomorze', color: '#4d7f70', printColor: '#bed4cc' },
        { id: 'kociewie', name: 'Kociewie', macro: 'pomorze', color: '#6d9dc5', printColor: '#c9dfef' },
        { id: 'krajna', name: 'Krajna', macro: 'pomorze', color: '#a8c686', printColor: '#d9e6c9' },
        { id: 'zulawy', name: 'Żuławy Wiślane', macro: 'pomorze', color: '#6eb5ad', printColor: '#c4e3df' },
        { id: 'powisle', name: 'Powiśle i Prusy Górne', macro: 'pomorze', color: '#5fa052', printColor: '#c5dec0' },
        { id: 'warmia', name: 'Warmia', macro: 'pomorze', color: '#b57ca3', printColor: '#e2cade' },
        { id: 'mazury', name: 'Mazury', macro: 'pomorze', color: '#7eb7af', printColor: '#cde4e0' },

        // Wielkopolska i Kujawy (7)
        { id: 'chelminska', name: 'Ziemia Chełmińska i Lubawska', macro: 'wielkopolska', color: '#cc6f5e', printColor: '#e9c7c0' },
        { id: 'dobrzynska', name: 'Ziemia Dobrzyńska', macro: 'wielkopolska', color: '#b27a52', printColor: '#dfcbb9' },
        { id: 'kujawy', name: 'Kujawy', macro: 'wielkopolska', color: '#df7d61', printColor: '#f1cec3' },
        { id: 'paluki', name: 'Pałuki', macro: 'wielkopolska', color: '#cfb049', printColor: '#ebe0b8' },
        { id: 'wielkopolska_sr', name: 'Wielkopolska Śr. i Płn.', macro: 'wielkopolska', color: '#edc95b', printColor: '#f4e7bd' },
        { id: 'wielkopolska_pzd', name: 'Wielkopolska Płd.-Zach. (Biskupizna)', macro: 'wielkopolska', color: '#dfb14d', printColor: '#f0dfba' },
        { id: 'kaliskie', name: 'Ziemia Kaliska i Konińska', macro: 'wielkopolska', color: '#cfa03c', printColor: '#e8d7b2' },

        // Mazowsze i Podlasie (7)
        { id: 'suwalszczyzna', name: 'Suwalszczyzna', macro: 'mazowsze', color: '#6b94bf', printColor: '#c9daec' },
        { id: 'podlasie_pln', name: 'Podlasie Płn. i Śr.', macro: 'mazowsze', color: '#8ab89d', printColor: '#d0e4d8' },
        { id: 'lomzynskie', name: 'Mazowsze Łomżyńskie i Wiskie', macro: 'mazowsze', color: '#c97c84', printColor: '#e9cacd' },
        { id: 'kurpie', name: 'Kurpie', macro: 'mazowsze', color: '#de833c', printColor: '#f2ceae' },
        { id: 'mazowsze_pln', name: 'Mazowsze Płockie i Zawkrzeńskie', macro: 'mazowsze', color: '#ebaa4b', printColor: '#f5ddb7' },
        { id: 'mazowsze_sr', name: 'Mazowsze Środkowe i Czerskie', macro: 'mazowsze', color: '#f0b889', printColor: '#f7e1ce' },
        { id: 'podlasie_pld', name: 'Podlasie Południowe', macro: 'mazowsze', color: '#a89ec9', printColor: '#ddd8eb' },

        // Polska Środkowa (4)
        { id: 'lowickie', name: 'Księstwo Łowickie', macro: 'srodkowa', color: '#de6958', printColor: '#f1c2bc' },
        { id: 'leczyckie', name: 'Łęczyckie i Łódzkie', macro: 'srodkowa', color: '#cf878c', printColor: '#ebd0d2' },
        { id: 'sieradzkie', name: 'Sieradzkie i Wieluńskie', macro: 'srodkowa', color: '#ba7a86', printColor: '#e2c9ce' },
        { id: 'piotrkowskie', name: 'Piotrkowskie i Opoczyńskie', macro: 'srodkowa', color: '#d89a78', printColor: '#edd5c8' },

        // Śląsk i Ziemie Zachodnie (5)
        { id: 'ziemia_lubuska', name: 'Ziemia Lubuska', macro: 'slask', color: '#b8b0cb', printColor: '#e1deea' },
        { id: 'dolny_slask', name: 'Dolny Śląsk', macro: 'slask', color: '#a4adc4', printColor: '#d9dde7' },
        { id: 'sudety_klodzko', name: 'Sudety i Ziemia Kłodzka', macro: 'slask', color: '#8490ad', printColor: '#cbd0dc' },
        { id: 'slask_opolski', name: 'Śląsk Opolski', macro: 'slask', color: '#8e969e', printColor: '#d2d5d8' },
        { id: 'gorny_slask', name: 'Górny Śląsk', macro: 'slask', color: '#6b727a', printColor: '#c3c6c9' },

        // Małopolska i Podkarpacie (12)
        { id: 'radomskie', name: 'Ziemia Radomska', macro: 'malopolska', color: '#b38d74', printColor: '#dfd0c6' },
        { id: 'kielecczyzna', name: 'Kielecczyzna', macro: 'malopolska', color: '#c49d80', printColor: '#e7d7cb' },
        { id: 'sandomierskie', name: 'Ziemia Sandomierska i Ponidzie', macro: 'malopolska', color: '#b8be8f', printColor: '#e0e3d0' },
        { id: 'czestochowskie', name: 'Częstochowskie i Zagłębie', macro: 'malopolska', color: '#9aa5a8', printColor: '#d6dbdc' },
        { id: 'lubelszczyzna', name: 'Lubelszczyzna', macro: 'malopolska', color: '#9ec48d', printColor: '#d7e8d0' },
        { id: 'zamojszczyzna', name: 'Zamojszczyzna i Chełmskie', macro: 'malopolska', color: '#8ab39e', printColor: '#cee0d6' },
        { id: 'krakowiacy', name: 'Krakowiacy', macro: 'malopolska', color: '#d47c6a', printColor: '#edc9c2' },
        { id: 'podhale', name: 'Podhale, Spisz i Orawa', macro: 'malopolska', color: '#4d7ea1', printColor: '#b9cfe0' },
        { id: 'lachy', name: 'Lachy Sądeckie i Limanowskie', macro: 'malopolska', color: '#5c938c', printColor: '#c0d7d4' },
        { id: 'pogorzanie', name: 'Pogórzanie i Bieszczady', macro: 'malopolska', color: '#7ea15b', printColor: '#ccdbb9' },
        { id: 'lasowiacy', name: 'Lasowiacy', macro: 'malopolska', color: '#8db37c', printColor: '#d1e1ca' },
        { id: 'rzeszowiacy', name: 'Rzeszowiacy i Przemyskie', macro: 'malopolska', color: '#b5aa62', printColor: '#e1dcbf' }
    ];

    // 16 dodatkowych regionów w trybie rozszerzonym (44 + 16 = 60)
    const EXTRA_REGIONS = [
        { id: 'pomorze_srodkowe', name: 'Pomorze Środkowe', macro: 'pomorze', color: '#b8d7e8', printColor: '#e5f0f6' },
        { id: 'prusy_dolne', name: 'Prusy Dolne (Barcja)', macro: 'pomorze', color: '#9ed2d1', printColor: '#d8eceb' },
        { id: 'lubawska', name: 'Ziemia Lubawska', macro: 'wielkopolska', color: '#76ab72', printColor: '#cbdeca' },
        { id: 'wielkopolska_wsch', name: 'Wielkopolska Wschodnia', macro: 'wielkopolska', color: '#c48f2b', printColor: '#e6d0a6' },
        { id: 'zawkrzenskie', name: 'Mazowsze Zawkrzeńskie', macro: 'mazowsze', color: '#e6b865', printColor: '#f5e1be' },
        { id: 'kurpie_biale', name: 'Kurpie Białe', macro: 'mazowsze', color: '#6ea36a', printColor: '#c8dcc6' },
        { id: 'rawskie', name: 'Mazowsze Rawskie', macro: 'srodkowa', color: '#e89d8b', printColor: '#f5d7d0' },
        { id: 'wielunskie', name: 'Ziemia Wieluńska', macro: 'srodkowa', color: '#a16b78', printColor: '#d9c5ca' },
        { id: 'opoczynskie', name: 'Opoczyńskie', macro: 'srodkowa', color: '#cc6f4e', printColor: '#ecc5b7' },
        { id: 'luzyce_wsch', name: 'Pogranicze Łużyckie', macro: 'slask', color: '#9696b8', printColor: '#d5d5e3' },
        { id: 'slask_cieszynski', name: 'Śląsk Cieszyński', macro: 'slask', color: '#5c827b', printColor: '#c1d1ce' },
        { id: 'zaglebie', name: 'Zagłębie Dąbrowskie', macro: 'malopolska', color: '#9e8f77', printColor: '#dad3c7' },
        { id: 'krakowiacy_wsch', name: 'Krakowiacy Wschodni', macro: 'malopolska', color: '#df9476', printColor: '#f2d3c6' },
        { id: 'gorale_zach', name: 'Górale Żywieccy i Babiogórscy', macro: 'malopolska', color: '#3f7396', printColor: '#b5cce0' },
        { id: 'przemyska', name: 'Ziemia Przemyska (Nadsanie)', macro: 'malopolska', color: '#a39958', printColor: '#dcd8bd' },
        { id: 'bieszczady', name: 'Bieszczady i Sanockie', macro: 'malopolska', color: '#5f7d59', printColor: '#c4d2c1' }
    ];

    // Pełna mapa wszystkich 380 powiatów Polski (plus alias jeleniogórski -> karkonoski)
    const POWIAT_REGION_MAP = {
        // dolnośląskie (30)
        'dolnośląskie|bolesławiecki': 'dolny_slask', 'dolnośląskie|dzierżoniowski': 'sudety_klodzko',
        'dolnośląskie|głogowski': 'dolny_slask', 'dolnośląskie|górowski': 'dolny_slask',
        'dolnośląskie|jaworski': 'sudety_klodzko', 'dolnośląskie|karkonoski': 'sudety_klodzko',
        'dolnośląskie|jeleniogórski': 'sudety_klodzko', 'dolnośląskie|jelenia góra': 'sudety_klodzko',
        'dolnośląskie|kamiennogórski': 'sudety_klodzko', 'dolnośląskie|kłodzki': 'sudety_klodzko',
        'dolnośląskie|legnicki': 'dolny_slask', 'dolnośląskie|legnica': 'dolny_slask',
        'dolnośląskie|lubański': 'dolny_slask', 'dolnośląskie|lubiński': 'dolny_slask',
        'dolnośląskie|lwówecki': 'sudety_klodzko', 'dolnośląskie|milicki': 'dolny_slask',
        'dolnośląskie|oleśnicki': 'dolny_slask', 'dolnośląskie|oławski': 'dolny_slask',
        'dolnośląskie|polkowicki': 'dolny_slask', 'dolnośląskie|strzeliński': 'dolny_slask',
        'dolnośląskie|średzki': 'dolny_slask', 'dolnośląskie|świdnicki': 'dolny_slask',
        'dolnośląskie|trzebnicki': 'dolny_slask', 'dolnośląskie|wałbrzyski': 'sudety_klodzko',
        'dolnośląskie|wałbrzych': 'sudety_klodzko', 'dolnośląskie|wołowski': 'dolny_slask',
        'dolnośląskie|wrocławski': 'dolny_slask', 'dolnośląskie|wrocław': 'dolny_slask',
        'dolnośląskie|ząbkowicki': 'sudety_klodzko', 'dolnośląskie|zgorzelecki': 'dolny_slask',
        'dolnośląskie|złotoryjski': 'sudety_klodzko',

        // kujawsko-pomorskie (23)
        'kujawsko-pomorskie|aleksandrowski': 'kujawy', 'kujawsko-pomorskie|brodnicki': 'chelminska',
        'kujawsko-pomorskie|bydgoski': 'kujawy', 'kujawsko-pomorskie|bydgoszcz': 'kujawy',
        'kujawsko-pomorskie|chełmiński': 'chelminska', 'kujawsko-pomorskie|golubsko-dobrzyński': 'chelminska',
        'kujawsko-pomorskie|grudziądzki': 'chelminska', 'kujawsko-pomorskie|grudziądz': 'chelminska',
        'kujawsko-pomorskie|inowrocławski': 'kujawy', 'kujawsko-pomorskie|lipnowski': 'dobrzynska',
        'kujawsko-pomorskie|mogileński': 'paluki', 'kujawsko-pomorskie|nakielski': 'krajna',
        'kujawsko-pomorskie|radziejowski': 'kujawy', 'kujawsko-pomorskie|rypiński': 'dobrzynska',
        'kujawsko-pomorskie|sępoleński': 'krajna', 'kujawsko-pomorskie|świecki': 'kociewie',
        'kujawsko-pomorskie|toruński': 'chelminska', 'kujawsko-pomorskie|toruń': 'chelminska',
        'kujawsko-pomorskie|tucholski': 'bory_tucholskie', 'kujawsko-pomorskie|wąbrzeski': 'chelminska',
        'kujawsko-pomorskie|włocławski': 'kujawy', 'kujawsko-pomorskie|włocławek': 'kujawy',
        'kujawsko-pomorskie|żniński': 'paluki',

        // lubelskie (24)
        'lubelskie|bialski': 'podlasie_pld', 'lubelskie|biała podlaska': 'podlasie_pld',
        'lubelskie|biłgorajski': 'zamojszczyzna', 'lubelskie|chełmski': 'zamojszczyzna',
        'lubelskie|chełm': 'zamojszczyzna', 'lubelskie|hrubieszowski': 'zamojszczyzna',
        'lubelskie|janowski': 'lubelszczyzna', 'lubelskie|krasnostawski': 'zamojszczyzna',
        'lubelskie|kraśnicki': 'lubelszczyzna', 'lubelskie|lubartowski': 'lubelszczyzna',
        'lubelskie|lubelski': 'lubelszczyzna', 'lubelskie|lublin': 'lubelszczyzna',
        'lubelskie|łęczyński': 'lubelszczyzna', 'lubelskie|łukowski': 'podlasie_pld',
        'lubelskie|opolski': 'lubelszczyzna', 'lubelskie|parczewski': 'podlasie_pld',
        'lubelskie|puławski': 'lubelszczyzna', 'lubelskie|radzyński': 'podlasie_pld',
        'lubelskie|rycki': 'lubelszczyzna', 'lubelskie|świdnicki': 'lubelszczyzna',
        'lubelskie|tomaszowski': 'zamojszczyzna', 'lubelskie|włodawski': 'zamojszczyzna',
        'lubelskie|zamojski': 'zamojszczyzna', 'lubelskie|zamość': 'zamojszczyzna',

        // lubuskie (14)
        'lubuskie|gorzowski': 'ziemia_lubuska', 'lubuskie|gorzów wielkopolski': 'ziemia_lubuska',
        'lubuskie|krośnieński': 'ziemia_lubuska', 'lubuskie|międzyrzecki': 'ziemia_lubuska',
        'lubuskie|nowosolski': 'dolny_slask', 'lubuskie|słubicki': 'ziemia_lubuska',
        'lubuskie|strzelecko-drezdenecki': 'ziemia_lubuska', 'lubuskie|sulęciński': 'ziemia_lubuska',
        'lubuskie|świebodziński': 'ziemia_lubuska', 'lubuskie|wschowski': 'wielkopolska_pzd',
        'lubuskie|zielonogórski': 'ziemia_lubuska', 'lubuskie|zielona góra': 'ziemia_lubuska',
        'lubuskie|żagański': 'dolny_slask', 'lubuskie|żarski': 'dolny_slask',

        // łódzkie (24)
        'łódzkie|bełchatowski': 'sieradzkie', 'łódzkie|brzeziński': 'leczyckie',
        'łódzkie|kutnowski': 'leczyckie', 'łódzkie|łaski': 'sieradzkie',
        'łódzkie|łęczycki': 'leczyckie', 'łódzkie|łowicki': 'lowickie',
        'łódzkie|łódzki wschodni': 'leczyckie', 'łódzkie|łódź': 'leczyckie',
        'łódzkie|opoczyński': 'piotrkowskie', 'łódzkie|pabianicki': 'sieradzkie',
        'łódzkie|pajęczański': 'sieradzkie', 'łódzkie|piotrkowski': 'piotrkowskie',
        'łódzkie|piotrków trybunalski': 'piotrkowskie', 'łódzkie|poddębicki': 'leczyckie',
        'łódzkie|radomszczański': 'piotrkowskie', 'łódzkie|rawski': 'lowickie',
        'łódzkie|sieradzki': 'sieradzkie', 'łódzkie|skierniewicki': 'lowickie',
        'łódzkie|skierniewice': 'lowickie', 'łódzkie|tomaszowski': 'piotrkowskie',
        'łódzkie|wieluński': 'sieradzkie', 'łódzkie|wieruszowski': 'sieradzkie',
        'łódzkie|zduńskowolski': 'sieradzkie', 'łódzkie|zgierski': 'leczyckie',

        // małopolskie (22)
        'małopolskie|bocheński': 'krakowiacy', 'małopolskie|brzeski': 'krakowiacy',
        'małopolskie|chrzanowski': 'krakowiacy', 'małopolskie|dąbrowski': 'krakowiacy',
        'małopolskie|gorlicki': 'pogorzanie', 'małopolskie|krakowski': 'krakowiacy',
        'małopolskie|kraków': 'krakowiacy', 'małopolskie|limanowski': 'lachy',
        'małopolskie|miechowski': 'krakowiacy', 'małopolskie|myślenicki': 'krakowiacy',
        'małopolskie|nowosądecki': 'lachy', 'małopolskie|nowy sącz': 'lachy',
        'małopolskie|nowotarski': 'podhale', 'małopolskie|olkuski': 'krakowiacy',
        'małopolskie|oświęcimski': 'krakowiacy', 'małopolskie|proszowicki': 'krakowiacy',
        'małopolskie|suski': 'podhale', 'małopolskie|tarnowski': 'krakowiacy',
        'małopolskie|tarnów': 'krakowiacy', 'małopolskie|tatrzański': 'podhale',
        'małopolskie|wadowicki': 'krakowiacy', 'małopolskie|wielicki': 'krakowiacy',

        // mazowieckie (42)
        'mazowieckie|białobrzeski': 'radomskie', 'mazowieckie|ciechanowski': 'mazowsze_pln',
        'mazowieckie|garwoliński': 'mazowsze_sr', 'mazowieckie|gostyniński': 'mazowsze_pln',
        'mazowieckie|grodziski': 'mazowsze_sr', 'mazowieckie|grójecki': 'mazowsze_sr',
        'mazowieckie|kozienicki': 'radomskie', 'mazowieckie|legionowski': 'mazowsze_sr',
        'mazowieckie|lipski': 'radomskie', 'mazowieckie|łosicki': 'podlasie_pld',
        'mazowieckie|makowski': 'kurpie', 'mazowieckie|miński': 'mazowsze_sr',
        'mazowieckie|mławski': 'mazowsze_pln', 'mazowieckie|nowodworski': 'mazowsze_sr',
        'mazowieckie|ostrołęcki': 'kurpie', 'mazowieckie|ostrołęka': 'kurpie',
        'mazowieckie|ostrowski': 'kurpie', 'mazowieckie|otwocki': 'mazowsze_sr',
        'mazowieckie|piaseczyński': 'mazowsze_sr', 'mazowieckie|płocki': 'mazowsze_pln',
        'mazowieckie|płock': 'mazowsze_pln', 'mazowieckie|płoński': 'mazowsze_pln',
        'mazowieckie|pruszkowski': 'mazowsze_sr', 'mazowieckie|przasnyski': 'kurpie',
        'mazowieckie|przysuski': 'radomskie', 'mazowieckie|pułtuski': 'kurpie',
        'mazowieckie|radomski': 'radomskie', 'mazowieckie|radom': 'radomskie',
        'mazowieckie|siedlecki': 'podlasie_pld', 'mazowieckie|siedlce': 'podlasie_pld',
        'mazowieckie|sierpecki': 'mazowsze_pln', 'mazowieckie|sochaczewski': 'mazowsze_sr',
        'mazowieckie|sokołowski': 'podlasie_pld', 'mazowieckie|szydłowiecki': 'radomskie',
        'mazowieckie|warszawa': 'mazowsze_sr', 'mazowieckie|warszawski zachodni': 'mazowsze_sr',
        'mazowieckie|węgrowski': 'podlasie_pld', 'mazowieckie|wołomiński': 'mazowsze_sr',
        'mazowieckie|wyszkowski': 'kurpie', 'mazowieckie|zwoleński': 'radomskie',
        'mazowieckie|żuromiński': 'mazowsze_pln', 'mazowieckie|żyrardowski': 'mazowsze_sr',

        // opolskie (12)
        'opolskie|brzeski': 'dolny_slask', 'opolskie|głubczycki': 'slask_opolski',
        'opolskie|kędzierzyńsko-kozielski': 'slask_opolski', 'opolskie|kluczborski': 'slask_opolski',
        'opolskie|krapkowicki': 'slask_opolski', 'opolskie|namysłowski': 'dolny_slask',
        'opolskie|nyski': 'slask_opolski', 'opolskie|oleski': 'slask_opolski',
        'opolskie|opolski': 'slask_opolski', 'opolskie|opole': 'slask_opolski',
        'opolskie|prudnicki': 'slask_opolski', 'opolskie|strzelecki': 'slask_opolski',

        // podkarpackie (25)
        'podkarpackie|bieszczadzki': 'pogorzanie', 'podkarpackie|brzozowski': 'pogorzanie',
        'podkarpackie|dębicki': 'rzeszowiacy', 'podkarpackie|jarosławski': 'rzeszowiacy',
        'podkarpackie|jasielski': 'pogorzanie', 'podkarpackie|kolbuszowski': 'lasowiacy',
        'podkarpackie|krośnieński': 'pogorzanie', 'podkarpackie|krosno': 'pogorzanie',
        'podkarpackie|leski': 'pogorzanie', 'podkarpackie|leżajski': 'lasowiacy',
        'podkarpackie|lubaczowski': 'rzeszowiacy', 'podkarpackie|łańcucki': 'rzeszowiacy',
        'podkarpackie|mielecki': 'lasowiacy', 'podkarpackie|niżański': 'lasowiacy',
        'podkarpackie|przemyski': 'rzeszowiacy', 'podkarpackie|przemyśl': 'rzeszowiacy',
        'podkarpackie|przeworski': 'rzeszowiacy', 'podkarpackie|ropczycko-sędziszowski': 'rzeszowiacy',
        'podkarpackie|rzeszowski': 'rzeszowiacy', 'podkarpackie|rzeszów': 'rzeszowiacy',
        'podkarpackie|sanocki': 'pogorzanie', 'podkarpackie|stalowowolski': 'lasowiacy',
        'podkarpackie|strzyżowski': 'pogorzanie', 'podkarpackie|tarnobrzeski': 'lasowiacy',
        'podkarpackie|tarnobrzeg': 'lasowiacy',

        // podlaskie (17)
        'podlaskie|augustowski': 'suwalszczyzna', 'podlaskie|białostocki': 'podlasie_pln',
        'podlaskie|białystok': 'podlasie_pln', 'podlaskie|bielski': 'podlasie_pln',
        'podlaskie|grajewski': 'lomzynskie', 'podlaskie|hajnowski': 'podlasie_pln',
        'podlaskie|kolneński': 'kurpie', 'podlaskie|łomżyński': 'lomzynskie',
        'podlaskie|łomża': 'lomzynskie', 'podlaskie|moniecki': 'podlasie_pln',
        'podlaskie|sejneński': 'suwalszczyzna', 'podlaskie|siemiatycki': 'podlasie_pln',
        'podlaskie|sokólski': 'podlasie_pln', 'podlaskie|suwalski': 'suwalszczyzna',
        'podlaskie|suwałki': 'suwalszczyzna', 'podlaskie|wysokomazowiecki': 'lomzynskie',
        'podlaskie|zambrowski': 'lomzynskie',

        // pomorskie (20)
        'pomorskie|bytowski': 'kaszuby', 'pomorskie|chojnicki': 'bory_tucholskie',
        'pomorskie|człuchowski': 'pomorze_zach', 'pomorskie|gdański': 'kociewie',
        'pomorskie|gdańsk': 'zulawy', 'pomorskie|gdynia': 'kaszuby',
        'pomorskie|kartuski': 'kaszuby', 'pomorskie|kościerski': 'kaszuby',
        'pomorskie|kwidzyński': 'powisle', 'pomorskie|lęborski': 'kaszuby',
        'pomorskie|malborski': 'zulawy', 'pomorskie|nowodworski': 'zulawy',
        'pomorskie|pucki': 'kaszuby', 'pomorskie|słupski': 'pomorze_zach',
        'pomorskie|słupsk': 'pomorze_zach', 'pomorskie|sopot': 'kaszuby',
        'pomorskie|starogardzki': 'kociewie', 'pomorskie|sztumski': 'powisle',
        'pomorskie|tczewski': 'kociewie', 'pomorskie|wejherowski': 'kaszuby',

        // śląskie (36)
        'śląskie|będziński': 'czestochowskie', 'śląskie|bielski': 'gorny_slask',
        'śląskie|bielsko-biała': 'gorny_slask', 'śląskie|bieruńsko-lędziński': 'gorny_slask',
        'śląskie|bytom': 'gorny_slask', 'śląskie|chorzów': 'gorny_slask',
        'śląskie|cieszyński': 'gorny_slask', 'śląskie|częstochowski': 'czestochowskie',
        'śląskie|częstochowa': 'czestochowskie', 'śląskie|dąbrowa górnicza': 'czestochowskie',
        'śląskie|gliwicki': 'gorny_slask', 'śląskie|gliwice': 'gorny_slask',
        'śląskie|jastrzębie-zdrój': 'gorny_slask', 'śląskie|jaworzno': 'czestochowskie',
        'śląskie|katowice': 'gorny_slask', 'śląskie|kłobucki': 'czestochowskie',
        'śląskie|lubliniecki': 'gorny_slask', 'śląskie|mikołowski': 'gorny_slask',
        'śląskie|mysłowice': 'gorny_slask', 'śląskie|myszkowski': 'czestochowskie',
        'śląskie|piekary śląskie': 'gorny_slask', 'śląskie|pszczyński': 'gorny_slask',
        'śląskie|raciborski': 'gorny_slask', 'śląskie|ruda śląska': 'gorny_slask',
        'śląskie|rybnicki': 'gorny_slask', 'śląskie|rybnik': 'gorny_slask',
        'śląskie|siemianowice śląskie': 'gorny_slask', 'śląskie|sosnowiec': 'czestochowskie',
        'śląskie|świętochłowice': 'gorny_slask', 'śląskie|tarnogórski': 'gorny_slask',
        'śląskie|tychy': 'gorny_slask', 'śląskie|wodzisławski': 'gorny_slask',
        'śląskie|zabrze': 'gorny_slask', 'śląskie|zawierciański': 'czestochowskie',
        'śląskie|żory': 'gorny_slask', 'śląskie|żywiecki': 'podhale',

        // świętokrzyskie (14)
        'świętokrzyskie|buski': 'sandomierskie', 'świętokrzyskie|jędrzejowski': 'kielecczyzna',
        'świętokrzyskie|kazimierski': 'sandomierskie', 'świętokrzyskie|kielecki': 'kielecczyzna',
        'świętokrzyskie|kielce': 'kielecczyzna', 'świętokrzyskie|konecki': 'kielecczyzna',
        'świętokrzyskie|opatowski': 'sandomierskie', 'świętokrzyskie|ostrowiecki': 'kielecczyzna',
        'świętokrzyskie|pińczowski': 'sandomierskie', 'świętokrzyskie|sandomierski': 'sandomierskie',
        'świętokrzyskie|skarżyski': 'kielecczyzna', 'świętokrzyskie|starachowicki': 'kielecczyzna',
        'świętokrzyskie|staszowski': 'sandomierskie', 'świętokrzyskie|włoszczowski': 'kielecczyzna',

        // warmińsko-mazurskie (21)
        'warmińsko-mazurskie|bartoszycki': 'mazury', 'warmińsko-mazurskie|braniewski': 'warmia',
        'warmińsko-mazurskie|działdowski': 'mazury', 'warmińsko-mazurskie|elbląski': 'zulawy',
        'warmińsko-mazurskie|elbląg': 'zulawy', 'warmińsko-mazurskie|ełcki': 'mazury',
        'warmińsko-mazurskie|giżycki': 'mazury', 'warmińsko-mazurskie|gołdapski': 'mazury',
        'warmińsko-mazurskie|iławski': 'powisle', 'warmińsko-mazurskie|kętrzyński': 'mazury',
        'warmińsko-mazurskie|lidzbarski': 'warmia', 'warmińsko-mazurskie|mrągowski': 'mazury',
        'warmińsko-mazurskie|nidzicki': 'mazury', 'warmińsko-mazurskie|nowomiejski': 'chelminska',
        'warmińsko-mazurskie|olecki': 'mazury', 'warmińsko-mazurskie|olsztyński': 'warmia',
        'warmińsko-mazurskie|olsztyn': 'warmia', 'warmińsko-mazurskie|ostródzki': 'powisle',
        'warmińsko-mazurskie|piski': 'mazury', 'warmińsko-mazurskie|szczycieński': 'mazury',
        'warmińsko-mazurskie|węgorzewski': 'mazury',

        // wielkopolskie (35)
        'wielkopolskie|chodzieski': 'wielkopolska_sr', 'wielkopolskie|czarnkowsko-trzcianecki': 'wielkopolska_sr',
        'wielkopolskie|gnieźnieński': 'wielkopolska_sr', 'wielkopolskie|gostyński': 'wielkopolska_pzd',
        'wielkopolskie|grodziski': 'wielkopolska_sr', 'wielkopolskie|jarociński': 'wielkopolska_pzd',
        'wielkopolskie|kaliski': 'kaliskie', 'wielkopolskie|kalisz': 'kaliskie',
        'wielkopolskie|kępiński': 'kaliskie', 'wielkopolskie|kolski': 'kaliskie',
        'wielkopolskie|koniński': 'kaliskie', 'wielkopolskie|konin': 'kaliskie',
        'wielkopolskie|kościański': 'wielkopolska_pzd', 'wielkopolskie|krotoszyński': 'wielkopolska_pzd',
        'wielkopolskie|leszczyński': 'wielkopolska_pzd', 'wielkopolskie|leszno': 'wielkopolska_pzd',
        'wielkopolskie|międzychodzki': 'wielkopolska_sr', 'wielkopolskie|nowotomyski': 'wielkopolska_sr',
        'wielkopolskie|obornicki': 'wielkopolska_sr', 'wielkopolskie|ostrowski': 'kaliskie',
        'wielkopolskie|ostrzeszowski': 'kaliskie', 'wielkopolskie|pilski': 'krajna',
        'wielkopolskie|pleszewski': 'kaliskie', 'wielkopolskie|poznański': 'wielkopolska_sr',
        'wielkopolskie|poznań': 'wielkopolska_sr', 'wielkopolskie|rawicki': 'wielkopolska_pzd',
        'wielkopolskie|słupecki': 'wielkopolska_sr', 'wielkopolskie|szamotulski': 'wielkopolska_sr',
        'wielkopolskie|średzki': 'wielkopolska_sr', 'wielkopolskie|śremski': 'wielkopolska_sr',
        'wielkopolskie|turecki': 'kaliskie', 'wielkopolskie|wągrowiecki': 'paluki',
        'wielkopolskie|wolsztyński': 'wielkopolska_pzd', 'wielkopolskie|wrzesiński': 'wielkopolska_sr',
        'wielkopolskie|złotowski': 'krajna',

        // zachodniopomorskie (21)
        'zachodniopomorskie|białogardzki': 'pomorze_zach', 'zachodniopomorskie|choszczeński': 'pomorze_zach',
        'zachodniopomorskie|drawski': 'pomorze_zach', 'zachodniopomorskie|goleniowski': 'pomorze_zach',
        'zachodniopomorskie|gryficki': 'pomorze_zach', 'zachodniopomorskie|gryfiński': 'pomorze_zach',
        'zachodniopomorskie|kamieński': 'pomorze_zach', 'zachodniopomorskie|kołobrzeski': 'pomorze_zach',
        'zachodniopomorskie|koszaliński': 'pomorze_zach', 'zachodniopomorskie|koszalin': 'pomorze_zach',
        'zachodniopomorskie|łobeski': 'pomorze_zach', 'zachodniopomorskie|myśliborski': 'pomorze_zach',
        'zachodniopomorskie|policki': 'pomorze_zach', 'zachodniopomorskie|pyrzycki': 'pomorze_zach',
        'zachodniopomorskie|sławieński': 'pomorze_zach', 'zachodniopomorskie|stargardzki': 'pomorze_zach',
        'zachodniopomorskie|szczecinecki': 'pomorze_zach', 'zachodniopomorskie|szczecin': 'pomorze_zach',
        'zachodniopomorskie|świdwiński': 'pomorze_zach', 'zachodniopomorskie|świnoujście': 'pomorze_zach',
        'zachodniopomorskie|wałecki': 'pomorze_zach'
    };

    // Nadpisania dla trybu rozszerzonego (60 regionów)
    const EXTENDED_COUNTY_OVERRIDES = {
        'pomorskie|słupski': 'pomorze_srodkowe', 'pomorskie|słupsk': 'pomorze_srodkowe',
        'pomorskie|człuchowski': 'pomorze_srodkowe', 'zachodniopomorskie|koszaliński': 'pomorze_srodkowe',
        'zachodniopomorskie|koszalin': 'pomorze_srodkowe', 'zachodniopomorskie|kołobrzeski': 'pomorze_srodkowe',
        'zachodniopomorskie|białogardzki': 'pomorze_srodkowe', 'zachodniopomorskie|sławieński': 'pomorze_srodkowe',
        'zachodniopomorskie|szczecinecki': 'pomorze_srodkowe', 'zachodniopomorskie|świdwiński': 'pomorze_srodkowe',
        'zachodniopomorskie|drawski': 'pomorze_srodkowe', 'zachodniopomorskie|wałecki': 'pomorze_srodkowe',

        'warmińsko-mazurskie|bartoszycki': 'prusy_dolne', 'warmińsko-mazurskie|kętrzyński': 'prusy_dolne',
        'warmińsko-mazurskie|węgorzewski': 'prusy_dolne', 'warmińsko-mazurskie|gołdapski': 'prusy_dolne',
        'warmińsko-mazurskie|nowomiejski': 'lubawska',

        'wielkopolskie|koniński': 'wielkopolska_wsch', 'wielkopolskie|konin': 'wielkopolska_wsch',
        'wielkopolskie|kolski': 'wielkopolska_wsch', 'wielkopolskie|turecki': 'wielkopolska_wsch',

        'mazowieckie|sierpecki': 'zawkrzenskie', 'mazowieckie|żuromiński': 'zawkrzenskie',
        'mazowieckie|mławski': 'zawkrzenskie', 'mazowieckie|przasnyski': 'zawkrzenskie',
        'mazowieckie|ciechanowski': 'zawkrzenskie',

        'mazowieckie|pułtuski': 'kurpie_biale', 'mazowieckie|wyszkowski': 'kurpie_biale',
        'mazowieckie|ostrowski': 'kurpie_biale',

        'łódzkie|rawski': 'rawskie', 'łódzkie|skierniewicki': 'rawskie', 'łódzkie|skierniewice': 'rawskie',
        'łódzkie|wieluński': 'wielunskie', 'łódzkie|wieruszowski': 'wielunskie',
        'łódzkie|opoczyński': 'opoczynskie', 'łódzkie|tomaszowski': 'opoczynskie',

        'dolnośląskie|zgorzelecki': 'luzyce_wsch', 'dolnośląskie|lubański': 'luzyce_wsch',
        'lubuskie|żarski': 'luzyce_wsch', 'lubuskie|żagański': 'luzyce_wsch',

        'śląskie|cieszyński': 'slask_cieszynski', 'śląskie|bielski': 'slask_cieszynski',
        'śląskie|bielsko-biała': 'slask_cieszynski',

        'śląskie|sosnowiec': 'zaglebie', 'śląskie|dąbrowa górnicza': 'zaglebie',
        'śląskie|jaworzno': 'zaglebie', 'śląskie|będziński': 'zaglebie',

        'małopolskie|bocheński': 'krakowiacy_wsch', 'małopolskie|brzeski': 'krakowiacy_wsch',
        'małopolskie|dąbrowski': 'krakowiacy_wsch', 'małopolskie|tarnowski': 'krakowiacy_wsch',
        'małopolskie|tarnów': 'krakowiacy_wsch',

        'śląskie|żywiecki': 'gorale_zach', 'małopolskie|suski': 'gorale_zach',

        'podkarpackie|przemyski': 'przemyska', 'podkarpackie|przemyśl': 'przemyska',
        'podkarpackie|jarosławski': 'przemyska', 'podkarpackie|lubaczowski': 'przemyska',

        'podkarpackie|sanocki': 'bieszczady', 'podkarpackie|leski': 'bieszczady',
        'podkarpackie|bieszczadzki': 'bieszczady'
    };

    // Notatki etnograficzne (strój/folklor, kuchnia, pogranicza)
    const REGION_DETAILS = {
        kaszuby: { note: 'Wyrazista odrębność języka kaszubskiego i tradycji morskich; Gdańsk to pogranicze kaszubsko-żuławskie.', dress: 'Siedmiobarwny haft kaszubski, czepce złotnice, tabakiery.', cuisine: 'Zupa z brukwi (brëkwianka), śledzie po kaszubsku, ruchanki.' },
        pomorze_zach: { note: 'Obszar ukształtowany głównie przez powojenne osadnictwo z różnych regionów dawnej Polski.', dress: 'Zróżnicowana mozaika tradycji osadników z Kresów, Wielkopolski i Polski Centralnej.', cuisine: 'Ryby morskie i jeziorne, pierogi kresowe, paprykarz szczeciński.' },
        pomorze_srodkowe: { note: 'Dawna tradycja Słowińców (okolice Łeby i Kluk) oraz powojenne osadnictwo mieszane.', dress: 'Współczesne nawiązania do dziedzictwa słowińskiego i osadników.', cuisine: 'Wędzone ryby bałtyckie, zupy ziemniaczane.' },
        bory_tucholskie: { note: 'Borowiacy Tucholscy — puszczańska grupa na pograniczu kaszubsko-kociewsko-krajniackim.', dress: 'Złoty haft borowiacki i stonowane sukno leśne.', cuisine: 'Grzyby borowe, zupy z gęsiną, szneki.' },
        kociewie: { note: 'Łączy wpływy pomorskie, wielkopolskie i dolnowiślane.', dress: 'Barwny haft kociewski z motywami maków, chabrów i kłosów.', cuisine: 'Fefernuski, grochówka kociewska, placki ziemniaczane.' },
        krajna: { note: 'Historyczne pogranicze wielkopolsko-pomorskie nad Notecią i Gwdą.', dress: 'Haft krajeński o geometryczno-roślinnych wzorach i ciemne sukmany.', cuisine: 'Czarnina, plince, parzybroda.' },
        zulawy: { note: 'Nizinna delta Wisły ukształtowana m.in. przez tradycje mennonickie i osadnictwo powojenne.', dress: 'Dziedzictwo domów podcieniowych i dawnych strojów osadników niderlandzkich.', cuisine: 'Ryby wiślane, nalewki owocowe, chleb żuławski.' },
        powisle: { note: 'Pogranicze nad Dolną Wisłą i dawny Oberland (Prusy Górne).', dress: 'Tradycje sztumskie i kwidzyńskie oraz powojenna synteza kultur.', cuisine: 'Potrawy z kapusty, zupy mleczne, ryby z jezior.' },
        warmia: { note: 'Historyczne dominium biskupie o wyraźnej odrębności katolickiej względem protestanckich Mazur.', dress: 'Kaftany warmińskie i słynne czepce „twarde” zdobione szychowymi haftami.', cuisine: 'Dzyndzałki z hreczką i skrzeczkami, karmuszka.' },
        mazury: { note: 'Południe regionu to rdzenne Mazury; północ (Barcja) ukształtowana po 1945 r.', dress: 'Ciemne sukmany, bogate wyszywane zapaski i czepce mazurskie.', cuisine: 'Farszynki, kartacze, ryby mazurskie, sękacz.' },
        prusy_dolne: { note: 'Historyczna Barcja i Natangia — po 1945 r. w dużej mierze ludność napływowa.', dress: 'Tradycje mieszane kresowo-centralnopolskie.', cuisine: 'Kartacze, babka ziemniaczana, ryby.' },
        chelminska: { note: 'Ziemia Chełmińska i Lubawska — historyczne pogranicze kujawsko-pomorsko-mazowieckie.', dress: 'Ciemne sukmany z czerwonym obszyciem i białe płócienne koszule.', cuisine: 'Pierniki toruńskie, gęsina, kluchy z kapustą.' },
        lubawska: { note: 'Niewielka historyczna kraina na styku ziemi chełmińskiej, Ostródy i Mazowsza.', dress: 'Lokalne stroje lubawskie łączące wzory chełmińskie i warmińskie.', cuisine: 'Potrawy mączne i gęsie.' },
        dobrzynska: { note: 'Kraina między Wisłą, Drwęcą a Skrwą — silnie związana z Kujawami i Mazowszem Płockim.', dress: 'Haft dobrzyński oraz sukmany granatowe z pasami.', cuisine: 'Kugel ziemniaczany, zupa owocowa.' },
        kujawy: { note: 'Kolebka kujawiaka i bogatego haftu białego; Bydgoszcz na styku Kujaw i Krajny.', dress: 'Granatowe sukienne jaki, chusty czepcowe, haft kujawski.', cuisine: 'Żur kujawski, gęsie pipki, powidła śliwkowe.' },
        paluki: { note: 'Stara kraina na pograniczu Wielkopolski i Kujaw z tradycją archeologiczną Biskupina.', dress: 'Zdobne białe czepce pałuckie i haft na tiulu.', cuisine: 'Szagówki, kluchy ziemniaczane, gęsina.' },
        wielkopolska_sr: { note: 'Kolebka państwowości polskiej o silnym etosie pracy organicznej.', dress: 'Bambry poznańskie, bogato zdobione czepki tiulowe i kornety.', cuisine: 'Pyry z gzikiem, kaczka z pyzami, rogal świętomarciński.' },
        wielkopolska_pzd: { note: 'W okolicach Krobi (pow. gostyński) wyróżnia się barwna enklawa Biskupian.', dress: 'Krochmalone kryzy i białe czepki biskupiańskie.', cuisine: 'Plince, ślepe ryby, modra kapusta.' },
        kaliskie: { note: 'Wschodnie i południowe rubieże Wielkopolski na styku z Kujawami i Łęczyckiem.', dress: 'Kaliskie: ciemne sukno, wstążki, hafty kordonkowe i białe czepce.', cuisine: 'Kaczka pieczona, kiszka, szare kluski.' },
        wielkopolska_wsch: { note: 'Przejściowy pas między Wielkopolską a Kujawami i ziemią łęczycką.', dress: 'Proste stroje lniane i sukienne z elementami kujawskimi.', cuisine: 'Ziemniaki parowane, barszcz biały.' },
        suwalszczyzna: { note: 'Pogranicze polsko-litewskie o unikalnej przyrodzie i tradycji wielokulturowej.', dress: 'Tkane krajki, lniane płótna z motywami geometrycznymi.', cuisine: 'Kartacze, babka i kiszka ziemniaczana, sękacz, mrowisko.' },
        podlasie_pln: { note: 'Wielokulturowe pogranicze polsko-białorusko-tatarskie z bogatym budownictwem drewnianym.', dress: 'Słynne podlaskie tkaniny dwuosnowowe i lniane wyszywanki.', cuisine: 'Kiszka ziemniaczana, babka, pierekaczewnik.' },
        lomzynskie: { note: 'Dawna północno-wschodnia część Mazowsza (ziemia łomżyńska i wiska).', dress: 'Wełniaki w pasy, koszule z haftem krzyżykowym.', cuisine: 'Fafernuchy, rejbak, zupa grzybowa.' },
        kurpie: { note: 'Puszcza Zielona (i Biała) — jedna z najbardziej wyrazistych grup etnograficznych Polski.', dress: 'Zielone i czerwone spódnice, bursztynowe korale, wycinanki leluje.', cuisine: 'Fafernuchy, piwo kozicowe, rejbak.' },
        kurpie_biale: { note: 'Puszcza Biała zasiedlona w XVIII w. m.in. przez osadników z Puszczy Zielonej.', dress: 'Białe i czerwone hafty roślinne, czerwone spódnice i gorsety.', cuisine: 'Placki z tartych ziemniaków, miód puszczański.' },
        mazowsze_pln: { note: 'Historyczne Mazowsze Płockie oraz pogranicze z ziemią dobrzyńską.', dress: 'Długie granatowe sukmany i pasiaste wełniaki.', cuisine: 'Kaczka z jabłkami, kapusta z grochem.' },
        zawkrzenskie: { note: 'Dawna północno-zachodnia część Mazowsza (Mława, Sierpc, Ciechanów).', dress: 'Pasiaste kiecki i chusty z kwiatowym nadrukiem.', cuisine: 'Kugel, zupy na zakwasie, kluski kładzione.' },
        mazowsze_sr: { note: 'Centralne Mazowsze i dawna ziemia czerska — kolebka mazurka i oberka.', dress: 'Granatowe kapoty, pasiaste zapaski, chusty kwiatowe.', cuisine: 'Flaki warszawskie, barszcz z uszkami, sady grójeckie.' },
        podlasie_pld: { note: 'Nadbużańskie Podlasie (Siedlce, Biała Podlaska, Łuków, Węgrów).', dress: 'Tradycje tkackie nadbużańskie i hafty krzyżykowe.', cuisine: 'Pierogi z gryką, korowaj weselny, sękacz.' },
        lowickie: { note: 'Dawne Księstwo Łowickie — ikona polskiego folkloru i barwnych procesji.', dress: 'Słynne łowickie pasiaste wełniaki i wycinanki kodry/gwiozdy.', cuisine: 'Zupa z gęsiny, pyzy łowickie, kartoflanka.' },
        rawskie: { note: 'Dawne województwo rawskie — historycznie zachodnia część Mazowsza.', dress: 'Pasiaki rawskie i czarne aksamitne gorsety.', cuisine: 'Kluski ziemniaczane, żurek.' },
        leczyckie: { note: 'Stara ziemia łęczycka z legendą o diable Borucie oraz region łódzki.', dress: 'Czerwono-zielono-żółte wełniaki i czarne kapoty.', cuisine: 'Zalewajka łódzka, prażoki.' },
        sieradzkie: { note: 'Ziemia sieradzka (oraz wieluńska) o bogatej tradycji pieśniowej i tkackiej.', dress: 'Sieradzkie pasiaki w tonacji amarantowo-niebieskiej.', cuisine: 'Zalewajka sieradzka, pierogi z kaszą.' },
        wielunskie: { note: 'Historyczna ziemia wieluńska — pas przejściowy między Sieradzem, Kaliszem i Śląskiem.', dress: 'Zapaski w szerokie pasy, białe koszule lniane.', cuisine: 'Prażonki, wodzionka pogranicza.' },
        piotrkowskie: { note: 'Styk historycznych ziem sieradzkiej, łęczyckiej i północnej Małopolski.', dress: 'Wełniaki piotrkowskie i opoczyńskie o żywej czerwieni.', cuisine: 'Zalewajka, kugel, żurek na zakwasie.' },
        opoczynskie: { note: 'Opocznianie — znani z wyrazistych pasiaków i tradycyjnych oberków.', dress: 'Ognistopomarańczowo-czerwone pasiaki opoczyńskie.', cuisine: 'Kugel opoczyński, zalewajka.' },
        ziemia_lubuska: { note: 'Kraina silnie przemieszana po 1945 r., słynąca z odradzających się winnic.', dress: 'Dziedzictwo osadników z Kresów, Wielkopolski i Podkarpacia.', cuisine: 'Wina lubuskie, pierogi kresowe, dziczyzna.' },
        luzyce_wsch: { note: 'Polska część historycznych Łużyc Dolnych i Górnych na wschód od Nysy Łużyckiej.', dress: 'Historyczne wpływy sasko-łużyckie oraz kultura powojenna.', cuisine: 'Potrawy ziemniaczane i kapuściane.' },
        dolny_slask: { note: 'Kulturowy tygiel po 1945 r. łączący dziedzictwo śląskie z tradycjami przesiedleńców.', dress: 'Zróżnicowane stroje osadników i rekonstrukcje dolnośląskie.', cuisine: 'Kluski śląskie, pierogi ruskie, karp milicki.' },
        sudety_klodzko: { note: 'Górskie pasma Sudetów i historyczna ziemia kłodzka o wpływach śląsko-czeskich.', dress: 'Pamiątki tkactwa sudeckiego i osadnictwa góralskiego/kresowego.', cuisine: 'Pstrąg kłodzki, zupy czosnkowe, sery górskie.' },
        slask_opolski: { note: 'Historyczne zachodnie rubieże Górnego Śląska z bogatym folklorem i kroszonkami.', dress: 'Kaftany opolskie, jedwabne chusty i misternie rytowane kroszonki.', cuisine: 'Kluski śląskie, rolada z modrą kapustą, kołocz śląski.' },
        gorny_slask: { note: 'Silna tożsamość regionalna, gwara śląska, dziedzictwo górnicze i orkiestry dęte.', dress: 'Strój rozbarski (szorce, jakle, czerwone korale, czepce).', cuisine: 'Rolada, kluski z dziurką, modra kapusta, wodzionka, żur.' },
        slask_cieszynski: { note: 'Historyczne księstwo nad Olzą i Białą z unikalnymi srebrnymi ozdobami stroju.', dress: 'Strój cieszyński z filigranowymi hoczkami, orpą i złotym żywotkiem.', cuisine: 'Placki na blasze, bachor, kołacze.' },
        zaglebie: { note: 'Historycznie małopolska część woj. śląskiego (na wschód od Brynicy i Przemszy).', dress: 'Tradycje robotniczo-małopolskie odrębne od górnośląskich.', cuisine: 'Zalewajka zagłębiowska, kapuśniak, prażonki.' },
        radomskie: { note: 'Historycznie północna Małopolska (dawne woj. sandomierskie).', dress: 'Pasiaste zapaski radomskie, białe płócienne koszule.', cuisine: 'Kugel, żurek, jabłka grójecko-wareckie.' },
        kielecczyzna: { note: 'Region Gór Świętokrzyskich o bogatej tradycji ludowej i rzemiosła metalowego.', dress: 'Świętokrzyskie pasiaki czerwono-czarne z zielonymi paskami.', cuisine: 'Zalewajka świętokrzyska, pazibroda.' },
        sandomierskie: { note: 'Żyzne Ponidzie i Wyżyna Sandomierska o wielowiekowych tradycjach sadowniczych.', dress: 'Ciemne sukmany, chusty tureckie, zapaski.', cuisine: 'Jabłka sandomierskie, pierogi z kaszą i serem.' },
        czestochowskie: { note: 'Historyczna zachodnia Małopolska na Jurze Krakowsko-Częstochowskiej.', dress: 'Pasiaste zapaski jurajskie i tradycje pielgrzymkowe.', cuisine: 'Prażonki jurajskie, żurek na zakwasie.' },
        lubelszczyzna: { note: 'Wyżyna Lubelska i Powiśle Lubelskie — bogata muzyka ludowa i architektura.', dress: 'Strój lubelski i krzczonowski z kolorowymi wstążkami.', cuisine: 'Cebularz lubelski, forszmak, pierogi z kaszą gryczaną.' },
        zamojszczyzna: { note: 'Roztocze, Chełmszczyzna i Polesie Lubelskie — styk kultur Polski i Rusi.', dress: 'Strój biłgorajsko-tarnogrodzki o czarno-czerwonym hafcie.', cuisine: 'Piróg biłgorajski, karp, oleje roślinne.' },
        krakowiacy: { note: 'Krakowiacy Zachodni i Wschodni — ikoniczny strój krakowski i szopkarstwo.', dress: 'Sukmana biała lub granatowa, pawie pióra, pas z brzękadłami.', cuisine: 'Obwarzanek, maczanka krakowska, żurek, barszcz biały.' },
        krakowiacy_wsch: { note: 'Krakowiacy Wschodni (Bocheńskie, Brzeskie, Tarnowskie, Powiśle Dąbrowskie).', dress: 'Białe sukmany z czerwonymi wyszyciami i bogate gorsety.', cuisine: 'Proziaki, zupa z dyni, maczanka.' },
        podhale: { note: 'Podhale, Spisz i Orawa — żywa gwara, muzyka smyczkowa i styl zakopiański.', dress: 'Portki z parzenicami, cuchy, kierpce, spinki góralskie.', cuisine: 'Oscypek, kwaśnica, moskole, bundz.' },
        gorale_zach: { note: 'Górale Żywieccy i Babiogórscy w Beskidzie Żywieckim i Makowskim.', dress: 'Gorsety wyszywane koralikami, białe koszule i płócienne spódnice.', cuisine: 'Hałuszki, kwaśnica, placki z blachy.' },
        lachy: { note: 'Lachy Sądeckie i Limanowskie — przejście od Krakowiaków do górali.', dress: 'Granatowe kaftany sądeckie z bujnymi haftami „chwostami”.', cuisine: 'Pierogi z wędzonymi śliwkami, kwaśnica.' },
        pogorzanie: { note: 'Pogórzanie, Dolinianie oraz historyczne pogranicze z Łemkami i Bojkami.', dress: 'Płócienne gorsety, krywulki łemkowskie, białe sukmany.', cuisine: 'Proziaki, fuczki, hreczanyki, żurek.' },
        bieszczady: { note: 'Bieszczady i Sanockie — dziedzictwo Dolinian, Bojków i Łemków (po 1947 r. mieszane).', dress: 'Krywulki z koralików, wyszywane soroczki, sieraki.', cuisine: 'Fuczki, hreczanyki, warenyky (pierogi), sery karpackie.' },
        lasowiacy: { note: 'Dawna Puszcza Sandomierska (Kolbuszowa, Tarnobrzeg, Stalowa Wola, Mielec).', dress: 'Białe sukmany z czerwonymi obszyciami i korale.', cuisine: 'Proziaki, pierogi z kapustą i grzybami, zalewajka.' },
        rzeszowiacy: { note: 'Rzeszowiacy oraz Przeworszczacy — bogate stroje i żywe kapele ludowe.', dress: 'Błękitne i granatowe żupany, wyszywane gorsety i zapaski.', cuisine: 'Proziaki, gołąbki z ziemniakami, żurek rzeszowski.' },
        przemyska: { note: 'Ziemia Przemyska i Nadsanie — pogranicze kulturowe nad Sanem.', dress: 'Połączenie tradycji polskich i nadsańskich haftów.', cuisine: 'Pierogi z kapustą, proziaki, sery podpuszczkowe.' }
    };

    // 27 skansenów z obsługą podziału rozszerzonego (extRegId)
    const SKANSENY = [
        { id: 'wdzydze', name: 'Wdzydze Kiszewskie', full: 'Muzeum — Kaszubski Park Etnograficzny', lat: 54.0108, lng: 17.9261, regId: 'kaszuby' },
        { id: 'kluki', name: 'Kluki', full: 'Muzeum Wsi Słowińskiej w Klukach', lat: 54.6822, lng: 17.3247, regId: 'pomorze_zach', extRegId: 'pomorze_srodkowe' },
        { id: 'olsztynek', name: 'Olsztynek', full: 'Muzeum Budownictwa Ludowego — Park Etnograficzny', lat: 53.5930, lng: 20.2896, regId: 'mazury' },
        { id: 'nowogrod', name: 'Nowogród', full: 'Skansen Kurpiowski im. Adama Chętnika', lat: 53.2269, lng: 21.8744, regId: 'kurpie' },
        { id: 'jurowce', name: 'Jurowce / Wasilków', full: 'Podlaskie Muzeum Kultury Ludowej', lat: 53.2044, lng: 23.1494, regId: 'podlasie_pln' },
        { id: 'ciechanowiec', name: 'Ciechanowiec', full: 'Muzeum Rolnictwa im. ks. K. Kluka', lat: 52.6819, lng: 22.5015, regId: 'lomzynskie' },
        { id: 'sierpc', name: 'Sierpc', full: 'Muzeum Wsi Mazowieckiej w Sierpcu', lat: 52.8631, lng: 19.6736, regId: 'mazowsze_pln', extRegId: 'zawkrzenskie' },
        { id: 'klobka', name: 'Kłóbka', full: 'Kujawsko-Dobrzyński Park Etnograficzny', lat: 52.4567, lng: 19.0191, regId: 'kujawy' },
        { id: 'dzekanowice', name: 'Dziekanowice', full: 'Wielkopolski Park Etnograficzny', lat: 52.5225, lng: 17.3766, regId: 'wielkopolska_sr' },
        { id: 'wolsztyn', name: 'Wolsztyn', full: 'Skansen Budownictwa Ludowego Zachodniej Wielkopolski', lat: 52.1046, lng: 16.1011, regId: 'wielkopolska_pzd' },
        { id: 'zielonagora', name: 'Ochla', full: 'Muzeum Etnograficzne w Zielonej Górze — Ochli', lat: 51.8797, lng: 15.4692, regId: 'ziemia_lubuska' },
        { id: 'mauric', name: 'Maurzyce', full: 'Skansen w Maurzycach (Księżacy Łowiccy)', lat: 52.1436, lng: 19.8692, regId: 'lowickie' },
        { id: 'lublin_sk', name: 'Lublin', full: 'Muzeum Wsi Lubelskiej', lat: 51.2583, lng: 22.5056, regId: 'lubelszczyzna' },
        { id: 'radom_sk', name: 'Radom', full: 'Muzeum Wsi Radomskiej', lat: 51.3770, lng: 21.1140, regId: 'radomskie' },
        { id: 'tokarnia', name: 'Tokarnia', full: 'Park Etnograficzny Muzeum Wsi Kieleckiej', lat: 50.7689, lng: 20.4362, regId: 'kielecczyzna' },
        { id: 'opole_sk', name: 'Opole-Bierkowice', full: 'Muzeum Wsi Opolskiej', lat: 50.6844, lng: 17.8780, regId: 'slask_opolski' },
        { id: 'chorzow_sk', name: 'Chorzów', full: 'Górnośląski Park Etnograficzny', lat: 50.2896, lng: 18.9788, regId: 'gorny_slask' },
        { id: 'wisla_sk', name: 'Wisła', full: 'Muzeum Beskidzkie im. A. Podżorskiego', lat: 49.6561, lng: 18.8594, regId: 'gorny_slask', extRegId: 'slask_cieszynski' },
        { id: 'kudowa_sk', name: 'Pstrążna', full: 'Skansen Kultury Ludowej Pogórza Sudeckiego', lat: 50.4539, lng: 16.2869, regId: 'sudety_klodzko' },
        { id: 'wygielzow', name: 'Wygiełzów', full: 'Nadwiślański Park Etnograficzny', lat: 50.0720, lng: 19.4864, regId: 'krakowiacy' },
        { id: 'zubrzyca', name: 'Zubrzyca Górna', full: 'Orawski Park Etnograficzny', lat: 49.5742, lng: 19.6228, regId: 'podhale' },
        { id: 'lopuszna', name: 'Łopuszna', full: 'Zespół Dworski i tradycje Podhala', lat: 49.4767, lng: 20.1419, regId: 'podhale' },
        { id: 'nowysacz_sk', name: 'Nowy Sącz', full: 'Sądecki Park Etnograficzny', lat: 49.6192, lng: 20.7336, regId: 'lachy' },
        { id: 'szymbark', name: 'Szymbark', full: 'Skansen Wsi Pogórzańskiej', lat: 49.6231, lng: 21.0956, regId: 'pogorzanie' },
        { id: 'kolbuszowa', name: 'Kolbuszowa', full: 'Muzeum Kultury Ludowej w Kolbuszowej', lat: 50.2564, lng: 21.7517, regId: 'lasowiacy' },
        { id: 'markowa', name: 'Markowa', full: 'Skansen — Zagroda Muzeum Wsi Markowa', lat: 50.0258, lng: 22.3075, regId: 'rzeszowiacy' },
        { id: 'sanok_sk', name: 'Sanok', full: 'Muzeum Budownictwa Ludowego w Sanoku', lat: 49.5746, lng: 22.2122, regId: 'pogorzanie', extRegId: 'bieszczady' }
    ];

    // Progi automatycznego odsłaniania dodatkowych poziomów miast przy przybliżaniu
    const CITY_ZOOM_THRESHOLDS = {
        tier4: 7.15,
        tier5: 7.95
    };

    // 218 miast:
    // tier 1 (18): stolice województw
    // tier 2 (12 -> 30): Top 30
    // tier 3 (12 -> 42): ośrodki etnograficzno-historyczne
    // tier 4 (58 -> 100): pozostałe 28 miast na prawach powiatu (komplet 66) + 30 głównych miast regionalnych
    // tier 5 (118 -> 218): pozostałe miasta powiatowe i historyczne w całym kraju
    const CITIES = [
        // tier 1 — stolice województw (18)
        { name: 'Warszawa', lat: 52.2297, lng: 21.0122, pop: '1,86 mln', popNum: 1860, woj: 'mazowieckie', tier: 1, cap: true, prio: 100 },
        { name: 'Kraków', lat: 50.0647, lng: 19.9450, pop: '805 tys.', popNum: 805, woj: 'małopolskie', tier: 1, cap: true, prio: 96 },
        { name: 'Wrocław', lat: 51.1079, lng: 17.0385, pop: '674 tys.', popNum: 674, woj: 'dolnośląskie', tier: 1, cap: true, prio: 94 },
        { name: 'Łódź', lat: 51.7592, lng: 19.4560, pop: '658 tys.', popNum: 658, woj: 'łódzkie', tier: 1, cap: true, prio: 93 },
        { name: 'Poznań', lat: 52.4064, lng: 16.9252, pop: '541 tys.', popNum: 541, woj: 'wielkopolskie', tier: 1, cap: true, prio: 92 },
        { name: 'Gdańsk', lat: 54.3520, lng: 18.6466, pop: '486 tys.', popNum: 486, woj: 'pomorskie', tier: 1, cap: true, prio: 91 },
        { name: 'Szczecin', lat: 53.4285, lng: 14.5528, pop: '391 tys.', popNum: 391, woj: 'zachodniopomorskie', tier: 1, cap: true, prio: 89 },
        { name: 'Lublin', lat: 51.2465, lng: 22.5684, pop: '331 tys.', popNum: 331, woj: 'lubelskie', tier: 1, cap: true, prio: 88 },
        { name: 'Bydgoszcz', lat: 53.1235, lng: 18.0084, pop: '330 tys.', popNum: 330, woj: 'kujawsko-pomorskie', tier: 1, cap: true, prio: 87 },
        { name: 'Białystok', lat: 53.1325, lng: 23.1688, pop: '292 tys.', popNum: 292, woj: 'podlaskie', tier: 1, cap: true, prio: 86 },
        { name: 'Katowice', lat: 50.2649, lng: 19.0238, pop: '280 tys.', popNum: 280, woj: 'śląskie', tier: 1, cap: true, prio: 85 },
        { name: 'Rzeszów', lat: 50.0412, lng: 21.9991, pop: '197 tys.', popNum: 197, woj: 'podkarpackie', tier: 1, cap: true, prio: 83 },
        { name: 'Toruń', lat: 53.0138, lng: 18.5984, pop: '195 tys.', popNum: 195, woj: 'kujawsko-pomorskie', tier: 1, cap: true, prio: 82 },
        { name: 'Kielce', lat: 50.8661, lng: 20.6286, pop: '183 tys.', popNum: 183, woj: 'świętokrzyskie', tier: 1, cap: true, prio: 81 },
        { name: 'Olsztyn', lat: 53.7784, lng: 20.4801, pop: '168 tys.', popNum: 168, woj: 'warmińsko-mazurskie', tier: 1, cap: true, prio: 80 },
        { name: 'Zielona Góra', lat: 51.9356, lng: 15.5062, pop: '139 tys.', popNum: 139, woj: 'lubuskie', tier: 1, cap: true, prio: 78 },
        { name: 'Opole', lat: 50.6751, lng: 17.9213, pop: '126 tys.', popNum: 126, woj: 'opolskie', tier: 1, cap: true, prio: 77 },
        { name: 'Gorzów Wielkopolski', lat: 52.7325, lng: 15.2369, pop: '116 tys.', popNum: 116, woj: 'lubuskie', tier: 1, cap: true, prio: 76 },

        // tier 2 — Top 30 (12 -> 30)
        { name: 'Gdynia', lat: 54.5189, lng: 18.5305, pop: '242 tys.', popNum: 242, woj: 'pomorskie', tier: 2, cap: false, prio: 74 },
        { name: 'Częstochowa', lat: 50.8118, lng: 19.1203, pop: '208 tys.', popNum: 208, woj: 'śląskie', tier: 2, cap: false, prio: 73 },
        { name: 'Radom', lat: 51.4027, lng: 21.1471, pop: '197 tys.', popNum: 197, woj: 'mazowieckie', tier: 2, cap: false, prio: 72 },
        { name: 'Sosnowiec', lat: 50.2863, lng: 19.1041, pop: '189 tys.', popNum: 189, woj: 'śląskie', tier: 2, cap: false, prio: 68 },
        { name: 'Gliwice', lat: 50.2945, lng: 18.6714, pop: '171 tys.', popNum: 171, woj: 'śląskie', tier: 2, cap: false, prio: 67 },
        { name: 'Zabrze', lat: 50.3249, lng: 18.7857, pop: '155 tys.', popNum: 155, woj: 'śląskie', tier: 2, cap: false, prio: 63 },
        { name: 'Bielsko-Biała', lat: 49.8224, lng: 19.0584, pop: '166 tys.', popNum: 166, woj: 'śląskie', tier: 2, cap: false, prio: 69 },
        { name: 'Bytom', lat: 50.3484, lng: 18.9157, pop: '149 tys.', popNum: 149, woj: 'śląskie', tier: 2, cap: false, prio: 61 },
        { name: 'Rybnik', lat: 50.0971, lng: 18.5463, pop: '131 tys.', popNum: 131, woj: 'śląskie', tier: 2, cap: false, prio: 64 },
        { name: 'Tychy', lat: 50.1372, lng: 18.9664, pop: '123 tys.', popNum: 123, woj: 'śląskie', tier: 2, cap: false, prio: 60 },
        { name: 'Elbląg', lat: 54.1561, lng: 19.4045, pop: '113 tys.', popNum: 113, woj: 'warmińsko-mazurskie', tier: 2, cap: false, prio: 70 },
        { name: 'Płock', lat: 52.5463, lng: 19.7065, pop: '112 tys.', popNum: 112, woj: 'mazowieckie', tier: 2, cap: false, prio: 71 },

        // tier 3 — ośrodki etnograficzne / historyczne (12 -> 42)
        { name: 'Tarnów', lat: 50.0121, lng: 20.9858, pop: '104 tys.', popNum: 104, woj: 'małopolskie', tier: 3, cap: false, prio: 56 },
        { name: 'Kalisz', lat: 51.7611, lng: 18.0910, pop: '94 tys.', popNum: 94, woj: 'wielkopolskie', tier: 3, cap: false, prio: 58 },
        { name: 'Koszalin', lat: 54.1944, lng: 16.1722, pop: '106 tys.', popNum: 106, woj: 'zachodniopomorskie', tier: 3, cap: false, prio: 57 },
        { name: 'Nowy Sącz', lat: 49.6218, lng: 20.6970, pop: '80 tys.', popNum: 80, woj: 'małopolskie', tier: 3, cap: false, prio: 55 },
        { name: 'Gniezno', lat: 52.5349, lng: 17.5826, pop: '64 tys.', popNum: 64, woj: 'wielkopolskie', tier: 3, cap: false, prio: 59 },
        { name: 'Zamość', lat: 50.7231, lng: 23.2520, pop: '59 tys.', popNum: 59, woj: 'lubelskie', tier: 3, cap: false, prio: 55 },
        { name: 'Przemyśl', lat: 49.7839, lng: 22.7678, pop: '56 tys.', popNum: 56, woj: 'podkarpackie', tier: 3, cap: false, prio: 54 },
        { name: 'Łomża', lat: 53.1781, lng: 22.0594, pop: '60 tys.', popNum: 60, woj: 'podlaskie', tier: 3, cap: false, prio: 53 },
        { name: 'Suwałki', lat: 54.1115, lng: 22.9308, pop: '68 tys.', popNum: 68, woj: 'podlaskie', tier: 3, cap: false, prio: 54 },
        { name: 'Łowicz', lat: 52.1057, lng: 19.9447, pop: '26 tys.', popNum: 26, woj: 'łódzkie', tier: 3, cap: false, prio: 52 },
        { name: 'Sandomierz', lat: 50.6826, lng: 21.7490, pop: '22 tys.', popNum: 22, woj: 'świętokrzyskie', tier: 3, cap: false, prio: 52 },
        { name: 'Zakopane', lat: 49.2992, lng: 19.9496, pop: '25 tys.', popNum: 25, woj: 'małopolskie', tier: 3, cap: false, prio: 53 },

        // tier 4 — pozostałe 28 miast na prawach powiatu + 30 głównych miast regionalnych (58 -> 100)
        { name: 'Ruda Śląska', lat: 50.2584, lng: 18.8563, pop: '131 tys.', popNum: 131, woj: 'śląskie', tier: 4, cap: false, prio: 48 },
        { name: 'Dąbrowa Górnicza', lat: 50.3217, lng: 19.1949, pop: '114 tys.', popNum: 114, woj: 'śląskie', tier: 4, cap: false, prio: 47 },
        { name: 'Włocławek', lat: 52.6483, lng: 19.0677, pop: '102 tys.', popNum: 102, woj: 'kujawsko-pomorskie', tier: 4, cap: false, prio: 49 },
        { name: 'Wałbrzych', lat: 50.7714, lng: 16.2843, pop: '101 tys.', popNum: 101, woj: 'dolnośląskie', tier: 4, cap: false, prio: 49 },
        { name: 'Chorzów', lat: 50.2975, lng: 18.9545, pop: '101 tys.', popNum: 101, woj: 'śląskie', tier: 4, cap: false, prio: 46 },
        { name: 'Legnica', lat: 51.2070, lng: 16.1553, pop: '93 tys.', popNum: 93, woj: 'dolnośląskie', tier: 4, cap: false, prio: 48 },
        { name: 'Grudziądz', lat: 53.4837, lng: 18.7536, pop: '89 tys.', popNum: 89, woj: 'kujawsko-pomorskie', tier: 4, cap: false, prio: 48 },
        { name: 'Jaworzno', lat: 50.2053, lng: 19.2750, pop: '87 tys.', popNum: 87, woj: 'śląskie', tier: 4, cap: false, prio: 45 },
        { name: 'Słupsk', lat: 54.4641, lng: 17.0285, pop: '86 tys.', popNum: 86, woj: 'pomorskie', tier: 4, cap: false, prio: 49 },
        { name: 'Jastrzębie-Zdrój', lat: 49.9481, lng: 18.5989, pop: '83 tys.', popNum: 83, woj: 'śląskie', tier: 4, cap: false, prio: 45 },
        { name: 'Siedlce', lat: 52.1676, lng: 22.2902, pop: '76 tys.', popNum: 76, woj: 'mazowieckie', tier: 4, cap: false, prio: 49 },
        { name: 'Jelenia Góra', lat: 50.9044, lng: 15.7194, pop: '75 tys.', popNum: 75, woj: 'dolnośląskie', tier: 4, cap: false, prio: 48 },
        { name: 'Mysłowice', lat: 50.2385, lng: 19.1385, pop: '71 tys.', popNum: 71, woj: 'śląskie', tier: 4, cap: false, prio: 42 },
        { name: 'Konin', lat: 52.2230, lng: 18.2511, pop: '68 tys.', popNum: 68, woj: 'wielkopolskie', tier: 4, cap: false, prio: 48 },
        { name: 'Piotrków Trybunalski', lat: 51.4052, lng: 19.7030, pop: '67 tys.', popNum: 67, woj: 'łódzkie', tier: 4, cap: false, prio: 48 },
        { name: 'Siemianowice Śląskie', lat: 50.3056, lng: 19.0298, pop: '63 tys.', popNum: 63, woj: 'śląskie', tier: 4, cap: false, prio: 41 },
        { name: 'Żory', lat: 50.0469, lng: 18.6939, pop: '61 tys.', popNum: 61, woj: 'śląskie', tier: 4, cap: false, prio: 43 },
        { name: 'Leszno', lat: 51.8403, lng: 16.5749, pop: '60 tys.', popNum: 60, woj: 'wielkopolskie', tier: 4, cap: false, prio: 47 },
        { name: 'Chełm', lat: 51.1431, lng: 23.4712, pop: '58 tys.', popNum: 58, woj: 'lubelskie', tier: 4, cap: false, prio: 48 },
        { name: 'Biała Podlaska', lat: 52.0324, lng: 23.1165, pop: '55 tys.', popNum: 55, woj: 'lubelskie', tier: 4, cap: false, prio: 48 },
        { name: 'Piekary Śląskie', lat: 50.3766, lng: 18.9436, pop: '52 tys.', popNum: 52, woj: 'śląskie', tier: 4, cap: false, prio: 40 },
        { name: 'Ostrołęka', lat: 53.0846, lng: 21.5715, pop: '49 tys.', popNum: 49, woj: 'mazowieckie', tier: 4, cap: false, prio: 47 },
        { name: 'Skierniewice', lat: 51.9548, lng: 20.1583, pop: '46 tys.', popNum: 46, woj: 'łódzkie', tier: 4, cap: false, prio: 44 },
        { name: 'Świętochłowice', lat: 50.2921, lng: 18.9178, pop: '45 tys.', popNum: 45, woj: 'śląskie', tier: 4, cap: false, prio: 39 },
        { name: 'Krosno', lat: 49.6887, lng: 21.7706, pop: '44 tys.', popNum: 44, woj: 'podkarpackie', tier: 4, cap: false, prio: 46 },
        { name: 'Tarnobrzeg', lat: 50.5730, lng: 21.6794, pop: '44 tys.', popNum: 44, woj: 'podkarpackie', tier: 4, cap: false, prio: 44 },
        { name: 'Świnoujście', lat: 53.9105, lng: 14.2471, pop: '39 tys.', popNum: 39, woj: 'zachodniopomorskie', tier: 4, cap: false, prio: 47 },
        { name: 'Sopot', lat: 54.4416, lng: 18.5601, pop: '32 tys.', popNum: 32, woj: 'pomorskie', tier: 4, cap: false, prio: 41 },
        { name: 'Piła', lat: 53.1514, lng: 16.7378, pop: '70 tys.', popNum: 70, woj: 'wielkopolskie', tier: 4, cap: false, prio: 47 },
        { name: 'Ostrów Wielkopolski', lat: 51.6550, lng: 17.8069, pop: '69 tys.', popNum: 69, woj: 'wielkopolskie', tier: 4, cap: false, prio: 46 },
        { name: 'Inowrocław', lat: 52.7931, lng: 18.2611, pop: '68 tys.', popNum: 68, woj: 'kujawsko-pomorskie', tier: 4, cap: false, prio: 46 },
        { name: 'Lubin', lat: 51.3986, lng: 16.2015, pop: '68 tys.', popNum: 68, woj: 'dolnośląskie', tier: 4, cap: false, prio: 46 },
        { name: 'Stargard', lat: 53.3365, lng: 15.0504, pop: '66 tys.', popNum: 66, woj: 'zachodniopomorskie', tier: 4, cap: false, prio: 46 },
        { name: 'Pruszków', lat: 52.1706, lng: 20.8121, pop: '65 tys.', popNum: 65, woj: 'mazowieckie', tier: 4, cap: false, prio: 40 },
        { name: 'Głogów', lat: 51.6636, lng: 16.0845, pop: '63 tys.', popNum: 63, woj: 'dolnośląskie', tier: 4, cap: false, prio: 45 },
        { name: 'Ostrowiec Świętokrzyski', lat: 50.9293, lng: 21.3853, pop: '63 tys.', popNum: 63, woj: 'świętokrzyskie', tier: 4, cap: false, prio: 46 },
        { name: 'Pabianice', lat: 51.6644, lng: 19.3547, pop: '61 tys.', popNum: 61, woj: 'łódzkie', tier: 4, cap: false, prio: 42 },
        { name: 'Tarnowskie Góry', lat: 50.4437, lng: 18.8599, pop: '61 tys.', popNum: 61, woj: 'śląskie', tier: 4, cap: false, prio: 42 },
        { name: 'Ełk', lat: 53.8281, lng: 22.3647, pop: '60 tys.', popNum: 60, woj: 'warmińsko-mazurskie', tier: 4, cap: false, prio: 47 },
        { name: 'Tomaszów Mazowiecki', lat: 51.5313, lng: 20.0086, pop: '59 tys.', popNum: 59, woj: 'łódzkie', tier: 4, cap: false, prio: 44 },
        { name: 'Mielec', lat: 50.2871, lng: 21.4239, pop: '57 tys.', popNum: 57, woj: 'podkarpackie', tier: 4, cap: false, prio: 45 },
        { name: 'Tczew', lat: 54.0924, lng: 18.7779, pop: '57 tys.', popNum: 57, woj: 'pomorskie', tier: 4, cap: false, prio: 44 },
        { name: 'Kędzierzyn-Koźle', lat: 50.3498, lng: 18.2261, pop: '56 tys.', popNum: 56, woj: 'opolskie', tier: 4, cap: false, prio: 45 },
        { name: 'Stalowa Wola', lat: 50.5826, lng: 22.0536, pop: '56 tys.', popNum: 56, woj: 'podkarpackie', tier: 4, cap: false, prio: 45 },
        { name: 'Zgierz', lat: 51.8551, lng: 19.4061, pop: '54 tys.', popNum: 54, woj: 'łódzkie', tier: 4, cap: false, prio: 39 },
        { name: 'Bełchatów', lat: 51.3688, lng: 19.3567, pop: '53 tys.', popNum: 53, woj: 'łódzkie', tier: 4, cap: false, prio: 43 },
        { name: 'Świdnica', lat: 50.8438, lng: 16.4886, pop: '53 tys.', popNum: 53, woj: 'dolnośląskie', tier: 4, cap: false, prio: 44 },
        { name: 'Legionowo', lat: 52.4022, lng: 20.9265, pop: '53 tys.', popNum: 53, woj: 'mazowieckie', tier: 4, cap: false, prio: 39 },
        { name: 'Racibórz', lat: 50.0919, lng: 18.2194, pop: '50 tys.', popNum: 50, woj: 'śląskie', tier: 4, cap: false, prio: 44 },
        { name: 'Zawiercie', lat: 50.4877, lng: 19.4166, pop: '47 tys.', popNum: 47, woj: 'śląskie', tier: 4, cap: false, prio: 42 },
        { name: 'Wejherowo', lat: 54.6052, lng: 18.2356, pop: '46 tys.', popNum: 46, woj: 'pomorskie', tier: 4, cap: false, prio: 43 },
        { name: 'Starogard Gdański', lat: 53.9675, lng: 18.5266, pop: '45 tys.', popNum: 45, woj: 'pomorskie', tier: 4, cap: false, prio: 43 },
        { name: 'Starachowice', lat: 51.0369, lng: 21.0714, pop: '45 tys.', popNum: 45, woj: 'świętokrzyskie', tier: 4, cap: false, prio: 43 },
        { name: 'Puławy', lat: 51.4166, lng: 21.9694, pop: '44 tys.', popNum: 44, woj: 'lubelskie', tier: 4, cap: false, prio: 44 },
        { name: 'Radomsko', lat: 51.0669, lng: 19.4446, pop: '44 tys.', popNum: 44, woj: 'łódzkie', tier: 4, cap: false, prio: 43 },
        { name: 'Kołobrzeg', lat: 54.1759, lng: 15.5833, pop: '44 tys.', popNum: 44, woj: 'zachodniopomorskie', tier: 4, cap: false, prio: 45 },
        { name: 'Ciechanów', lat: 52.8819, lng: 20.6106, pop: '42 tys.', popNum: 42, woj: 'mazowieckie', tier: 4, cap: false, prio: 44 },
        { name: 'Nysa', lat: 50.4738, lng: 17.3344, pop: '42 tys.', popNum: 42, woj: 'opolskie', tier: 4, cap: false, prio: 44 },

        // tier 5 — miasta powiatowe, historyczne i turystyczne (118 -> 218)
        { name: 'Bolesławiec', lat: 51.2636, lng: 15.5656, pop: '37 tys.', popNum: 37, woj: 'dolnośląskie', tier: 5, cap: false, prio: 36 },
        { name: 'Oleśnica', lat: 51.2099, lng: 17.3831, pop: '35 tys.', popNum: 35, woj: 'dolnośląskie', tier: 5, cap: false, prio: 33 },
        { name: 'Oława', lat: 50.9456, lng: 17.2925, pop: '33 tys.', popNum: 33, woj: 'dolnośląskie', tier: 5, cap: false, prio: 32 },
        { name: 'Dzierżoniów', lat: 50.7281, lng: 16.6512, pop: '31 tys.', popNum: 31, woj: 'dolnośląskie', tier: 5, cap: false, prio: 33 },
        { name: 'Zgorzelec', lat: 51.1494, lng: 15.0084, pop: '29 tys.', popNum: 29, woj: 'dolnośląskie', tier: 5, cap: false, prio: 35 },
        { name: 'Kłodzko', lat: 50.4375, lng: 16.6525, pop: '25 tys.', popNum: 25, woj: 'dolnośląskie', tier: 5, cap: false, prio: 36 },
        { name: 'Kamienna Góra', lat: 50.7834, lng: 16.0309, pop: '17 tys.', popNum: 17, woj: 'dolnośląskie', tier: 5, cap: false, prio: 28 },
        { name: 'Brodnica', lat: 53.2597, lng: 19.3976, pop: '28 tys.', popNum: 28, woj: 'kujawsko-pomorskie', tier: 5, cap: false, prio: 34 },
        { name: 'Świecie', lat: 53.4095, lng: 18.4478, pop: '25 tys.', popNum: 25, woj: 'kujawsko-pomorskie', tier: 5, cap: false, prio: 32 },
        { name: 'Chełmno', lat: 53.3489, lng: 18.4256, pop: '18 tys.', popNum: 18, woj: 'kujawsko-pomorskie', tier: 5, cap: false, prio: 31 },
        { name: 'Nakło nad Notecią', lat: 53.1422, lng: 17.6018, pop: '17 tys.', popNum: 17, woj: 'kujawsko-pomorskie', tier: 5, cap: false, prio: 30 },
        { name: 'Tuchola', lat: 53.5877, lng: 17.8594, pop: '13 tys.', popNum: 13, woj: 'kujawsko-pomorskie', tier: 5, cap: false, prio: 31 },
        { name: 'Świdnik', lat: 51.2189, lng: 22.6967, pop: '37 tys.', popNum: 37, woj: 'lubelskie', tier: 5, cap: false, prio: 31 },
        { name: 'Kraśnik', lat: 50.9225, lng: 22.2270, pop: '32 tys.', popNum: 32, woj: 'lubelskie', tier: 5, cap: false, prio: 34 },
        { name: 'Łuków', lat: 51.9250, lng: 22.3827, pop: '27 tys.', popNum: 27, woj: 'lubelskie', tier: 5, cap: false, prio: 33 },
        { name: 'Biłgoraj', lat: 50.5409, lng: 22.7219, pop: '25 tys.', popNum: 25, woj: 'lubelskie', tier: 5, cap: false, prio: 34 },
        { name: 'Hrubieszów', lat: 50.8053, lng: 23.8926, pop: '16 tys.', popNum: 16, woj: 'lubelskie', tier: 5, cap: false, prio: 32 },
        { name: 'Włodawa', lat: 51.5471, lng: 23.5494, pop: '12 tys.', popNum: 12, woj: 'lubelskie', tier: 5, cap: false, prio: 32 },
        { name: 'Kazimierz Dolny', lat: 51.3208, lng: 21.9464, pop: '3 tys.', popNum: 3, woj: 'lubelskie', tier: 5, cap: false, prio: 29 },
        { name: 'Nowa Sól', lat: 51.8036, lng: 15.7169, pop: '37 tys.', popNum: 37, woj: 'lubuskie', tier: 5, cap: false, prio: 36 },
        { name: 'Żary', lat: 51.6421, lng: 15.1373, pop: '35 tys.', popNum: 35, woj: 'lubuskie', tier: 5, cap: false, prio: 36 },
        { name: 'Żagań', lat: 51.6177, lng: 15.3148, pop: '24 tys.', popNum: 24, woj: 'lubuskie', tier: 5, cap: false, prio: 33 },
        { name: 'Świebodzin', lat: 52.2484, lng: 15.5337, pop: '21 tys.', popNum: 21, woj: 'lubuskie', tier: 5, cap: false, prio: 33 },
        { name: 'Międzyrzecz', lat: 52.4446, lng: 15.5784, pop: '17 tys.', popNum: 17, woj: 'lubuskie', tier: 5, cap: false, prio: 32 },
        { name: 'Słubice', lat: 52.3497, lng: 14.5594, pop: '16 tys.', popNum: 16, woj: 'lubuskie', tier: 5, cap: false, prio: 34 },
        { name: 'Kutno', lat: 52.2305, lng: 19.3642, pop: '41 tys.', popNum: 41, woj: 'łódzkie', tier: 5, cap: false, prio: 37 },
        { name: 'Sieradz', lat: 51.5956, lng: 18.7303, pop: '39 tys.', popNum: 39, woj: 'łódzkie', tier: 5, cap: false, prio: 37 },
        { name: 'Wieluń', lat: 51.2206, lng: 18.5700, pop: '21 tys.', popNum: 21, woj: 'łódzkie', tier: 5, cap: false, prio: 33 },
        { name: 'Opoczno', lat: 51.3755, lng: 20.2869, pop: '20 tys.', popNum: 20, woj: 'łódzkie', tier: 5, cap: false, prio: 33 },
        { name: 'Łęczyca', lat: 52.0596, lng: 19.1984, pop: '13 tys.', popNum: 13, woj: 'łódzkie', tier: 5, cap: false, prio: 31 },
        { name: 'Oświęcim', lat: 50.0344, lng: 19.2104, pop: '36 tys.', popNum: 36, woj: 'małopolskie', tier: 5, cap: false, prio: 37 },
        { name: 'Chrzanów', lat: 50.1355, lng: 19.4021, pop: '35 tys.', popNum: 35, woj: 'małopolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Olkusz', lat: 50.2810, lng: 19.5596, pop: '33 tys.', popNum: 33, woj: 'małopolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Nowy Targ', lat: 49.4778, lng: 20.0323, pop: '33 tys.', popNum: 33, woj: 'małopolskie', tier: 5, cap: false, prio: 36 },
        { name: 'Bochnia', lat: 49.9690, lng: 20.4303, pop: '29 tys.', popNum: 29, woj: 'małopolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Gorlice', lat: 49.6551, lng: 21.1597, pop: '26 tys.', popNum: 26, woj: 'małopolskie', tier: 5, cap: false, prio: 34 },
        { name: 'Wadowice', lat: 49.8832, lng: 19.4931, pop: '18 tys.', popNum: 18, woj: 'małopolskie', tier: 5, cap: false, prio: 32 },
        { name: 'Limanowa', lat: 49.7069, lng: 20.4227, pop: '14 tys.', popNum: 14, woj: 'małopolskie', tier: 5, cap: false, prio: 29 },
        { name: 'Piaseczno', lat: 52.0733, lng: 21.0269, pop: '52 tys.', popNum: 52, woj: 'mazowieckie', tier: 5, cap: false, prio: 32 },
        { name: 'Otwock', lat: 52.1058, lng: 21.2612, pop: '44 tys.', popNum: 44, woj: 'mazowieckie', tier: 5, cap: false, prio: 31 },
        { name: 'Mińsk Mazowiecki', lat: 52.1794, lng: 21.5725, pop: '40 tys.', popNum: 40, woj: 'mazowieckie', tier: 5, cap: false, prio: 34 },
        { name: 'Żyrardów', lat: 52.0494, lng: 20.4452, pop: '39 tys.', popNum: 39, woj: 'mazowieckie', tier: 5, cap: false, prio: 34 },
        { name: 'Wołomin', lat: 52.3492, lng: 21.2422, pop: '36 tys.', popNum: 36, woj: 'mazowieckie', tier: 5, cap: false, prio: 30 },
        { name: 'Sochaczew', lat: 52.2286, lng: 20.2377, pop: '34 tys.', popNum: 34, woj: 'mazowieckie', tier: 5, cap: false, prio: 34 },
        { name: 'Grodzisk Mazowiecki', lat: 52.1095, lng: 20.6232, pop: '34 tys.', popNum: 34, woj: 'mazowieckie', tier: 5, cap: false, prio: 30 },
        { name: 'Mława', lat: 53.1128, lng: 20.3847, pop: '30 tys.', popNum: 30, woj: 'mazowieckie', tier: 5, cap: false, prio: 34 },
        { name: 'Wyszków', lat: 52.5928, lng: 21.4584, pop: '26 tys.', popNum: 26, woj: 'mazowieckie', tier: 5, cap: false, prio: 32 },
        { name: 'Pułtusk', lat: 52.7037, lng: 21.0846, pop: '19 tys.', popNum: 19, woj: 'mazowieckie', tier: 5, cap: false, prio: 33 },
        { name: 'Sierpc', lat: 52.8631, lng: 19.6736, pop: '17 tys.', popNum: 17, woj: 'mazowieckie', tier: 5, cap: false, prio: 32 },
        { name: 'Brzeg', lat: 50.8608, lng: 17.4675, pop: '34 tys.', popNum: 34, woj: 'opolskie', tier: 5, cap: false, prio: 35 },
        { name: 'Kluczbork', lat: 50.9729, lng: 18.2181, pop: '22 tys.', popNum: 22, woj: 'opolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Prudnik', lat: 50.3204, lng: 17.5748, pop: '19 tys.', popNum: 19, woj: 'opolskie', tier: 5, cap: false, prio: 31 },
        { name: 'Dębica', lat: 50.0517, lng: 21.4115, pop: '44 tys.', popNum: 44, woj: 'podkarpackie', tier: 5, cap: false, prio: 36 },
        { name: 'Jarosław', lat: 50.0155, lng: 22.6778, pop: '36 tys.', popNum: 36, woj: 'podkarpackie', tier: 5, cap: false, prio: 36 },
        { name: 'Sanok', lat: 49.5553, lng: 22.2056, pop: '35 tys.', popNum: 35, woj: 'podkarpackie', tier: 5, cap: false, prio: 37 },
        { name: 'Jasło', lat: 49.7450, lng: 21.4725, pop: '33 tys.', popNum: 33, woj: 'podkarpackie', tier: 5, cap: false, prio: 34 },
        { name: 'Łańcut', lat: 50.0687, lng: 22.2292, pop: '18 tys.', popNum: 18, woj: 'podkarpackie', tier: 5, cap: false, prio: 31 },
        { name: 'Nisko', lat: 50.5186, lng: 22.1422, pop: '15 tys.', popNum: 15, woj: 'podkarpackie', tier: 5, cap: false, prio: 28 },
        { name: 'Ustrzyki Dolne', lat: 49.4314, lng: 22.5936, pop: '8 tys.', popNum: 8, woj: 'podkarpackie', tier: 5, cap: false, prio: 32 },
        { name: 'Augustów', lat: 53.8433, lng: 22.9797, pop: '29 tys.', popNum: 29, woj: 'podlaskie', tier: 5, cap: false, prio: 36 },
        { name: 'Bielsk Podlaski', lat: 52.7681, lng: 23.1920, pop: '24 tys.', popNum: 24, woj: 'podlaskie', tier: 5, cap: false, prio: 34 },
        { name: 'Zambrów', lat: 52.9854, lng: 22.2435, pop: '21 tys.', popNum: 21, woj: 'podlaskie', tier: 5, cap: false, prio: 31 },
        { name: 'Grajewo', lat: 53.6473, lng: 22.4555, pop: '21 tys.', popNum: 21, woj: 'podlaskie', tier: 5, cap: false, prio: 32 },
        { name: 'Hajnówka', lat: 52.7429, lng: 23.5836, pop: '19 tys.', popNum: 19, woj: 'podlaskie', tier: 5, cap: false, prio: 34 },
        { name: 'Sokółka', lat: 53.4071, lng: 23.4957, pop: '17 tys.', popNum: 17, woj: 'podlaskie', tier: 5, cap: false, prio: 31 },
        { name: 'Chojnice', lat: 53.6952, lng: 17.5570, pop: '39 tys.', popNum: 39, woj: 'pomorskie', tier: 5, cap: false, prio: 37 },
        { name: 'Kwidzyn', lat: 53.7269, lng: 18.9261, pop: '37 tys.', popNum: 37, woj: 'pomorskie', tier: 5, cap: false, prio: 35 },
        { name: 'Malbork', lat: 54.0359, lng: 19.0266, pop: '37 tys.', popNum: 37, woj: 'pomorskie', tier: 5, cap: false, prio: 36 },
        { name: 'Lębork', lat: 54.5393, lng: 17.7501, pop: '34 tys.', popNum: 34, woj: 'pomorskie', tier: 5, cap: false, prio: 35 },
        { name: 'Kościerzyna', lat: 54.1223, lng: 17.9813, pop: '23 tys.', popNum: 23, woj: 'pomorskie', tier: 5, cap: false, prio: 33 },
        { name: 'Kartuzy', lat: 54.3340, lng: 18.1981, pop: '14 tys.', popNum: 14, woj: 'pomorskie', tier: 5, cap: false, prio: 32 },
        { name: 'Bytów', lat: 54.1709, lng: 17.4894, pop: '16 tys.', popNum: 16, woj: 'pomorskie', tier: 5, cap: false, prio: 32 },
        { name: 'Hel', lat: 54.6081, lng: 18.8013, pop: '3 tys.', popNum: 3, woj: 'pomorskie', tier: 5, cap: false, prio: 30 },
        { name: 'Wodzisław Śląski', lat: 50.0021, lng: 18.4628, pop: '45 tys.', popNum: 45, woj: 'śląskie', tier: 5, cap: false, prio: 34 },
        { name: 'Będzin', lat: 50.3249, lng: 19.1286, pop: '55 tys.', popNum: 55, woj: 'śląskie', tier: 5, cap: false, prio: 32 },
        { name: 'Mikołów', lat: 50.1714, lng: 18.9041, pop: '41 tys.', popNum: 41, woj: 'śląskie', tier: 5, cap: false, prio: 30 },
        { name: 'Cieszyn', lat: 49.7495, lng: 18.6331, pop: '33 tys.', popNum: 33, woj: 'śląskie', tier: 5, cap: false, prio: 36 },
        { name: 'Myszków', lat: 50.5754, lng: 19.3270, pop: '30 tys.', popNum: 30, woj: 'śląskie', tier: 5, cap: false, prio: 31 },
        { name: 'Żywiec', lat: 49.6853, lng: 19.1924, pop: '30 tys.', popNum: 30, woj: 'śląskie', tier: 5, cap: false, prio: 35 },
        { name: 'Pszczyna', lat: 49.9781, lng: 18.9420, pop: '25 tys.', popNum: 25, woj: 'śląskie', tier: 5, cap: false, prio: 32 },
        { name: 'Lubliniec', lat: 50.6685, lng: 18.6853, pop: '23 tys.', popNum: 23, woj: 'śląskie', tier: 5, cap: false, prio: 31 },
        { name: 'Skarżysko-Kamienna', lat: 51.1131, lng: 20.8712, pop: '42 tys.', popNum: 42, woj: 'świętokrzyskie', tier: 5, cap: false, prio: 36 },
        { name: 'Końskie', lat: 51.1912, lng: 20.4052, pop: '18 tys.', popNum: 18, woj: 'świętokrzyskie', tier: 5, cap: false, prio: 32 },
        { name: 'Jędrzejów', lat: 50.6393, lng: 20.3046, pop: '14 tys.', popNum: 14, woj: 'świętokrzyskie', tier: 5, cap: false, prio: 30 },
        { name: 'Busko-Zdrój', lat: 50.4706, lng: 20.7186, pop: '15 tys.', popNum: 15, woj: 'świętokrzyskie', tier: 5, cap: false, prio: 32 },
        { name: 'Iława', lat: 53.5961, lng: 19.5666, pop: '32 tys.', popNum: 32, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 35 },
        { name: 'Ostróda', lat: 53.6967, lng: 19.9649, pop: '32 tys.', popNum: 32, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 35 },
        { name: 'Giżycko', lat: 54.0381, lng: 21.7644, pop: '28 tys.', popNum: 28, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 36 },
        { name: 'Kętrzyn', lat: 54.0768, lng: 21.3752, pop: '26 tys.', popNum: 26, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 34 },
        { name: 'Bartoszyce', lat: 54.2535, lng: 20.8082, pop: '22 tys.', popNum: 22, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 34 },
        { name: 'Szczytno', lat: 53.5626, lng: 20.9854, pop: '22 tys.', popNum: 22, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 33 },
        { name: 'Mrągowo', lat: 53.8644, lng: 21.3051, pop: '21 tys.', popNum: 21, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 34 },
        { name: 'Działdowo', lat: 53.2377, lng: 20.1774, pop: '20 tys.', popNum: 20, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 31 },
        { name: 'Pisz', lat: 53.6274, lng: 21.8125, pop: '18 tys.', popNum: 18, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 33 },
        { name: 'Braniewo', lat: 54.3797, lng: 19.8196, pop: '16 tys.', popNum: 16, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 32 },
        { name: 'Węgorzewo', lat: 54.2145, lng: 21.7478, pop: '11 tys.', popNum: 11, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 31 },
        { name: 'Mikołajki', lat: 53.8025, lng: 21.5707, pop: '4 tys.', popNum: 4, woj: 'warmińsko-mazurskie', tier: 5, cap: false, prio: 30 },
        { name: 'Września', lat: 52.3251, lng: 17.5652, pop: '31 tys.', popNum: 31, woj: 'wielkopolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Śrem', lat: 52.0886, lng: 17.0156, pop: '29 tys.', popNum: 29, woj: 'wielkopolskie', tier: 5, cap: false, prio: 32 },
        { name: 'Krotoszyn', lat: 51.6939, lng: 17.4366, pop: '28 tys.', popNum: 28, woj: 'wielkopolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Jarocin', lat: 51.9727, lng: 17.5026, pop: '26 tys.', popNum: 26, woj: 'wielkopolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Turek', lat: 52.0156, lng: 18.5006, pop: '26 tys.', popNum: 26, woj: 'wielkopolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Wągrowiec', lat: 52.8086, lng: 17.1995, pop: '25 tys.', popNum: 25, woj: 'wielkopolskie', tier: 5, cap: false, prio: 33 },
        { name: 'Kościan', lat: 52.0883, lng: 16.6487, pop: '24 tys.', popNum: 24, woj: 'wielkopolskie', tier: 5, cap: false, prio: 32 },
        { name: 'Gostyń', lat: 51.8794, lng: 17.0119, pop: '20 tys.', popNum: 20, woj: 'wielkopolskie', tier: 5, cap: false, prio: 31 },
        { name: 'Rawicz', lat: 51.6094, lng: 16.8576, pop: '20 tys.', popNum: 20, woj: 'wielkopolskie', tier: 5, cap: false, prio: 31 },
        { name: 'Szamotuły', lat: 52.6122, lng: 16.5778, pop: '19 tys.', popNum: 19, woj: 'wielkopolskie', tier: 5, cap: false, prio: 31 },
        { name: 'Złotów', lat: 53.3636, lng: 17.0408, pop: '18 tys.', popNum: 18, woj: 'wielkopolskie', tier: 5, cap: false, prio: 32 },
        { name: 'Kępno', lat: 51.2785, lng: 17.9892, pop: '14 tys.', popNum: 14, woj: 'wielkopolskie', tier: 5, cap: false, prio: 30 },
        { name: 'Szczecinek', lat: 53.7079, lng: 16.6994, pop: '38 tys.', popNum: 38, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 37 },
        { name: 'Police', lat: 53.5521, lng: 14.5718, pop: '31 tys.', popNum: 31, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 31 },
        { name: 'Wałcz', lat: 53.2775, lng: 16.4712, pop: '24 tys.', popNum: 24, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 34 },
        { name: 'Białogard', lat: 54.0067, lng: 15.9875, pop: '23 tys.', popNum: 23, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 33 },
        { name: 'Goleniów', lat: 53.5639, lng: 14.8286, pop: '22 tys.', popNum: 22, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 32 },
        { name: 'Gryfice', lat: 53.9144, lng: 15.1994, pop: '16 tys.', popNum: 16, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 32 },
        { name: 'Świdwin', lat: 53.7753, lng: 15.7773, pop: '15 tys.', popNum: 15, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 31 },
        { name: 'Drawsko Pomorskie', lat: 53.5322, lng: 15.8096, pop: '11 tys.', popNum: 11, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 31 },
        { name: 'Międzyzdroje', lat: 53.9285, lng: 14.4508, pop: '5 tys.', popNum: 5, woj: 'zachodniopomorskie', tier: 5, cap: false, prio: 29 }
    ];

    // Sieć rzeczna Polski (27 rzek: 8 głównych + 19 dopływów, rzek przymorskich i ramion delty Wisły)
    // Dopasowane do miast oraz dokładnych węzłów ujść/rozwidleń (0 km przerwy); wygładzane splajnem Catmull-Roma w app.js
    const RIVERS = [
        {
            id: 'wisla', name: 'Wisła', tier: 1, minWidth: 0.9, maxWidth: 3.3, labelOffsets: [0.24, 0.61],
            coords: [[49.611,18.999],[49.654,18.859],[49.738,18.789],[49.84,18.795],[49.94,18.938],[50.008,19.152],
                [50.044,19.218],[50.048,19.342],[50.022,19.505],[50.002,19.685],[50.036,19.818],[50.055,19.94],
                [50.059,20.068],[50.088,20.238],[50.148,20.435],[50.23,20.665],[50.289,20.805],[50.32,20.955],
                [50.388,21.148],[50.425,21.275],[50.452,21.358],[50.505,21.482],[50.585,21.662],[50.678,21.748],
                [50.745,21.845],[50.888,21.845],[51.015,21.812],[51.142,21.815],[51.258,21.898],[51.324,21.944],
                [51.415,21.958],[51.558,21.825],[51.662,21.622],[51.785,21.452],[51.868,21.298],[51.982,21.235],
                [52.105,21.158],[52.238,21.028],[52.345,20.935],[52.433,20.678],[52.412,20.435],[52.388,20.195],
                [52.478,19.935],[52.543,19.702],[52.615,19.44],[52.66,19.075],[52.778,18.902],[52.88,18.785],
                [53.002,18.678],[53.008,18.605],[53.065,18.38],[53.148,18.175],[53.268,18.315],[53.352,18.415],
                [53.408,18.472],[53.485,18.742],[53.645,18.828],[53.735,18.855],[53.835,18.828],[53.915,18.888],
                [54.092,18.798],[54.212,18.875],[54.308,18.932],[54.364,18.948]]
        },
        {
            id: 'odra', name: 'Odra', tier: 1, minWidth: 1.0, maxWidth: 2.9, labelOffsets: [0.39, 0.79],
            coords: [[49.94,18.32],[50.002,18.27],[50.092,18.228],[50.22,18.248],[50.335,18.175],[50.478,17.985],
                [50.565,17.958],[50.672,17.912],[50.768,17.712],[50.862,17.468],[50.95,17.302],[51.045,17.168],
                [51.112,17.035],[51.215,16.845],[51.288,16.645],[51.412,16.435],[51.552,16.298],[51.668,16.085],
                [51.732,15.862],[51.805,15.722],[51.945,15.612],[52.048,15.462],[52.035,15.318],[52.056,15.098],
                [52.068,14.758],[52.232,14.702],[52.352,14.552],[52.482,14.585],[52.582,14.628],[52.712,14.375],
                [52.842,14.132],[52.978,14.185],[53.065,14.322],[53.145,14.382],[53.255,14.482],[53.428,14.565],
                [53.556,14.582],[53.652,14.588]]
        },
        {
            id: 'warta', name: 'Warta', tier: 1, minWidth: 0.7, maxWidth: 2.3, parentId: 'odra', labelOffset: 0.56,
            coords: [[50.488,19.448],[50.618,19.335],[50.682,19.222],[50.815,19.128],[50.845,19.288],[50.968,19.418],
                [51.055,19.245],[51.078,19.048],[51.115,18.875],[51.288,18.782],[51.452,18.812],[51.595,18.735],
                [51.705,18.672],[51.845,18.678],[51.97,18.795],[52.105,18.758],[52.202,18.635],[52.225,18.255],
                [52.205,18.015],[52.165,17.685],[52.118,17.452],[52.088,17.018],[52.248,16.865],[52.408,16.938],
                [52.532,16.885],[52.648,16.805],[52.705,16.565],[52.712,16.382],[52.658,16.122],[52.605,15.885],
                [52.602,15.502],[52.742,15.398],[52.731,15.242],[52.642,14.922],[52.582,14.628]]
        },
        {
            id: 'narew', name: 'Narew', tier: 1, minWidth: 0.7, maxWidth: 2.0, parentId: 'wisla', labelOffset: 0.34,
            coords: [[52.918,23.825],[52.928,23.485],[52.952,23.225],[53.112,22.925],[53.208,22.768],[53.198,22.505],
                [53.198,22.382],[53.182,22.062],[53.228,21.878],[53.168,21.702],[53.088,21.572],[52.968,21.452],
                [52.885,21.385],[52.712,21.102],[52.548,21.062],[52.505,21.088],[52.482,20.995],[52.478,20.905],
                [52.433,20.678]]
        },
        {
            id: 'bug', name: 'Bug', tier: 1, minWidth: 0.7, maxWidth: 2.0, parentId: 'narew', labelOffset: 0.44,
            coords: [[50.482,24.228],[50.642,24.132],[50.798,24.022],[50.942,23.952],[51.052,23.868],[51.172,23.805],
                [51.348,23.662],[51.548,23.562],[51.762,23.555],[51.948,23.595],[52.088,23.648],[52.192,23.385],
                [52.278,23.168],[52.402,22.828],[52.408,22.655],[52.532,22.465],[52.662,22.315],[52.682,22.025],
                [52.692,21.845],[52.615,21.622],[52.592,21.458],[52.532,21.242],[52.505,21.088]]
        },
        {
            id: 'san', name: 'San', tier: 1, minWidth: 0.6, maxWidth: 1.85, parentId: 'wisla', labelOffset: 0.48,
            coords: [[49.092,22.752],[49.195,22.725],[49.268,22.585],[49.338,22.468],[49.398,22.452],[49.472,22.332],
                [49.558,22.212],[49.685,22.248],[49.812,22.238],[49.825,22.425],[49.795,22.642],[49.786,22.772],
                [49.882,22.852],[49.955,22.825],[50.022,22.688],[50.118,22.628],[50.202,22.522],[50.262,22.452],
                [50.388,22.342],[50.445,22.245],[50.495,22.265],[50.525,22.148],[50.578,22.042],[50.658,21.958],
                [50.745,21.845]]
        },
        {
            id: 'notec', name: 'Noteć', tier: 1, minWidth: 0.55, maxWidth: 1.55, parentId: 'warta', labelOffset: 0.52,
            coords: [[52.532,18.425],[52.668,18.318],[52.798,18.095],[52.862,17.952],[52.952,17.912],[53.095,17.805],
                [53.142,17.605],[53.132,17.285],[53.058,16.742],[52.922,16.582],[52.892,16.178],[52.852,16.012],
                [52.832,15.825],[52.742,15.398]]
        },
        {
            id: 'pilica', name: 'Pilica', tier: 1, minWidth: 0.55, maxWidth: 1.55, parentId: 'wisla', labelOffset: 0.45,
            coords: [[50.478,19.728],[50.628,19.748],[50.798,19.685],[50.942,19.812],[51.095,19.878],[51.345,19.885],
                [51.532,20.012],[51.545,20.145],[51.532,20.305],[51.615,20.578],[51.648,20.942],[51.782,21.198],
                [51.868,21.298]]
        },

        // Główne dopływy, rzeki przymorskie i ramiona delty Wisły
        {
            id: 'dunajec', name: 'Dunajec', tier: 2, minWidth: 0.5, maxWidth: 1.35, parentId: 'wisla', labelOffset: 0.55, minLabelZoom: 6.9,
            coords: [[49.392,19.882],[49.478,20.038],[49.448,20.285],[49.438,20.432],[49.552,20.618],[49.622,20.688],
                [49.742,20.698],[49.855,20.785],[49.965,20.848],[50.038,20.925],[50.145,20.865],[50.23,20.665]]
        },
        {
            id: 'wisloka', name: 'Wisłoka', tier: 2, minWidth: 0.45, maxWidth: 1.15, parentId: 'wisla', labelOffset: 0.52, minLabelZoom: 7.1,
            coords: [[49.495,21.488],[49.622,21.438],[49.745,21.468],[49.865,21.375],[49.985,21.318],[50.055,21.398],
                [50.175,21.435],[50.287,21.418],[50.405,21.375],[50.452,21.358]]
        },
        {
            id: 'wislok', name: 'Wisłok', tier: 2, minWidth: 0.45, maxWidth: 1.15, parentId: 'san', labelOffset: 0.8, minLabelZoom: 7.1,
            coords: [[49.455,21.958],[49.585,21.868],[49.692,21.768],[49.825,21.785],[49.878,21.862],[49.978,21.945],
                [50.042,22.008],[50.118,22.212],[50.165,22.398],[50.202,22.522]]
        },
        {
            id: 'wieprz', name: 'Wieprz', tier: 2, minWidth: 0.5, maxWidth: 1.3, parentId: 'wisla', labelOffset: 0.48, minLabelZoom: 6.9,
            coords: [[50.468,23.382],[50.618,23.025],[50.768,23.048],[50.985,23.168],[51.148,23.012],[51.305,22.885],
                [51.458,22.628],[51.648,22.452],[51.638,22.148],[51.558,21.825]]
        },
        {
            id: 'bzura', name: 'Bzura', tier: 2, minWidth: 0.45, maxWidth: 1.15, parentId: 'wisla', labelOffset: 0.52, minLabelZoom: 7.1,
            coords: [[51.855,19.475],[51.948,19.282],[52.062,19.198],[52.092,19.258],[52.078,19.512],[52.108,19.948],
                [52.228,20.232],[52.352,20.228],[52.388,20.195]]
        },
        {
            id: 'drweca', name: 'Drwęca', tier: 2, minWidth: 0.45, maxWidth: 1.2, parentId: 'wisla', labelOffset: 0.46, minLabelZoom: 7.0,
            coords: [[53.575,20.095],[53.698,19.965],[53.675,19.865],[53.575,19.725],[53.422,19.592],[53.258,19.398],
                [53.112,19.048],[53.035,18.785],[53.002,18.678]]
        },
        {
            id: 'brda', name: 'Brda', tier: 2, minWidth: 0.45, maxWidth: 1.15, parentId: 'wisla', labelOffset: 0.45, minLabelZoom: 7.1,
            coords: [[54.022,17.088],[53.918,17.345],[53.782,17.565],[53.668,17.745],[53.485,17.878],[53.312,17.945],
                [53.128,18.018],[53.148,18.175]]
        },
        {
            id: 'biebrza', name: 'Biebrza', tier: 2, minWidth: 0.45, maxWidth: 1.15, parentId: 'narew', labelOffset: 0.5, minLabelZoom: 7.1,
            coords: [[53.732,23.402],[53.682,23.112],[53.492,22.735],[53.468,22.635],[53.322,22.462],[53.198,22.382]]
        },
        {
            id: 'pisa', name: 'Pisa', tier: 2, minWidth: 0.45, maxWidth: 1.05, parentId: 'narew', labelOffset: 0.5, minLabelZoom: 7.4,
            coords: [[53.628,21.812],[53.505,21.832],[53.382,21.878],[53.228,21.878]]
        },
        {
            id: 'bobr', name: 'Bóbr', tier: 2, minWidth: 0.45, maxWidth: 1.3, parentId: 'odra', labelOffset: 0.52, minLabelZoom: 6.9,
            coords: [[50.692,15.962],[50.785,16.032],[50.872,15.902],[50.905,15.722],[51.022,15.662],[51.118,15.588],
                [51.265,15.562],[51.452,15.552],[51.562,15.525],[51.618,15.322],[51.798,15.222],[52.056,15.098]]
        },
        {
            id: 'nysa_luzycka', name: 'Nysa Łużycka', tier: 2, minWidth: 0.45, maxWidth: 1.25, parentId: 'odra', labelOffset: 0.55, minLabelZoom: 7.0,
            coords: [[50.872,14.825],[51.032,14.958],[51.15,14.998],[51.318,15.012],[51.472,14.948],[51.542,14.742],
                [51.762,14.668],[51.948,14.718],[52.068,14.758]]
        },
        {
            id: 'nysa_klodzka', name: 'Nysa Kłodzka', tier: 2, minWidth: 0.45, maxWidth: 1.2, parentId: 'odra', labelOffset: 0.55, minLabelZoom: 7.1,
            coords: [[50.155,16.662],[50.298,16.652],[50.438,16.652],[50.508,16.738],[50.468,16.952],[50.468,17.168],
                [50.476,17.332],[50.618,17.528],[50.745,17.612],[50.768,17.712]]
        },
        {
            id: 'prosna', name: 'Prosna', tier: 2, minWidth: 0.45, maxWidth: 1.1, parentId: 'warta', labelOffset: 0.48, minLabelZoom: 7.2,
            coords: [[51.028,18.422],[51.168,18.215],[51.298,18.148],[51.498,18.128],[51.758,18.088],[51.968,17.855],
                [52.165,17.685]]
        },
        {
            id: 'lyna', name: 'Łyna', tier: 2, minWidth: 0.45, maxWidth: 1.15, labelOffset: 0.48, minLabelZoom: 7.0,
            coords: [[53.408,20.438],[53.595,20.445],[53.778,20.478],[53.982,20.402],[54.128,20.585],[54.252,20.808],
                [54.272,21.025],[54.342,21.148]]
        },
        {
            id: 'rega', name: 'Rega', tier: 2, minWidth: 0.45, maxWidth: 1.05, labelOffset: 0.5, minLabelZoom: 7.3,
            coords: [[53.722,16.012],[53.775,15.778],[53.688,15.565],[53.782,15.398],[53.914,15.199],[54.052,15.268],
                [54.145,15.288]]
        },
        {
            id: 'parseta', name: 'Parsęta', tier: 2, minWidth: 0.45, maxWidth: 1.1, labelOffset: 0.5, minLabelZoom: 7.2,
            coords: [[53.732,16.432],[53.852,16.258],[54.006,15.988],[54.036,15.868],[54.108,15.698],[54.182,15.556]]
        },
        {
            id: 'slupia', name: 'Słupia', tier: 2, minWidth: 0.45, maxWidth: 1.1, labelOffset: 0.5, minLabelZoom: 7.2,
            coords: [[54.228,17.712],[54.272,17.508],[54.348,17.272],[54.465,17.032],[54.588,16.854]]
        },
        {
            id: 'nogat', name: 'Nogat', tier: 2, minWidth: 0.85, maxWidth: 1.25, parentId: 'wisla', labelOffset: 0.55, minLabelZoom: 7.6,
            coords: [[53.915,18.888],[53.972,18.965],[54.038,19.025],[54.132,19.168],[54.238,19.308]]
        },
        {
            id: 'martwa_wisla', name: 'Martwa Wisła', tier: 2, minWidth: 0.9, maxWidth: 1.1, parentId: 'wisla', hideLabel: true,
            coords: [[54.308,18.932],[54.345,18.828],[54.355,18.705],[54.358,18.662],[54.408,18.668]]
        }
    ];

    // Pasma górskie
    const MOUNTAINS = [
        { id: 'tatry', name: 'Tatry', lat: 49.24, lng: 19.95, rot: -10 },
        { id: 'pieniny', name: 'Pieniny', lat: 49.41, lng: 20.41, rot: -5 },
        { id: 'beskidy_z', name: 'Beskidy Zach.', lat: 49.56, lng: 19.25, rot: -16 },
        { id: 'beskid_sad', name: 'Beskid Sądecki', lat: 49.44, lng: 20.79, rot: -12 },
        { id: 'beskid_niski', name: 'Beskid Niski', lat: 49.49, lng: 21.48, rot: -14 },
        { id: 'bieszczady', name: 'Bieszczady', lat: 49.18, lng: 22.52, rot: 26 },
        { id: 'swietokrzyskie', name: 'Góry Świętokrzyskie', lat: 50.89, lng: 20.92, rot: 12 },
        { id: 'karkonosze', name: 'Karkonosze', lat: 50.76, lng: 15.65, rot: -16 },
        { id: 'sudety', name: 'Sudety', lat: 50.40, lng: 16.55, rot: 36 }
    ];

    // Etykiety kontekstowe
    const CONTEXT_LABELS = [
        { id: 'sea_baltic', name: 'Morze Bałtyckie', lat: 55.02, lng: 17.55, kind: 'sea' },
        { id: 'n_de', name: 'Niemcy', lat: 52.35, lng: 13.45, kind: 'context' },
        { id: 'n_cz', name: 'Czechy', lat: 49.70, lng: 16.25, kind: 'context' },
        { id: 'n_sk', name: 'Słowacja', lat: 48.88, lng: 19.75, kind: 'context' },
        { id: 'n_ua', name: 'Ukraina', lat: 50.25, lng: 25.05, kind: 'context' },
        { id: 'n_by', name: 'Białoruś', lat: 52.95, lng: 25.05, kind: 'context' },
        { id: 'n_lt', name: 'Litwa', lat: 54.68, lng: 24.15, kind: 'context' },
        { id: 'n_ru', name: 'Rosja\n(obw. królewiecki)', lat: 54.72, lng: 21.15, kind: 'context' }
    ];

    // Orientacyjne zabory ok. 1914 r. (przycinane dynamicznie do konturu Polski z PRG)
    const ZABORY = [
        {
            id: 'pruski',
            name: 'Zabór pruski',
            labelPos: [53.15, 16.95],
            color: '#2563eb',
            patId: 'pat-zabor-pruski',
            coords: [
                [55.6, 13.0], [55.6, 23.0], [54.2, 22.9], [53.6, 21.8], [53.15, 20.6],
                [53.05, 19.7], [52.90, 18.85], [52.48, 18.30], [52.10, 17.85],
                [51.72, 18.12], [51.15, 18.08], [50.70, 18.70], [50.23, 19.16],
                [50.02, 19.05], [49.40, 18.85], [48.5, 18.2], [48.5, 13.0]
            ]
        },
        {
            id: 'rosyjski',
            name: 'Zabór rosyjski',
            labelPos: [52.15, 22.15],
            color: '#dc2626',
            patId: 'pat-zabor-rosyjski',
            coords: [
                [55.6, 23.0], [55.6, 25.6], [49.8, 25.6], [50.32, 24.15], [50.45, 23.25],
                [50.56, 22.38], [50.68, 21.75], [50.38, 21.05], [50.14, 20.30],
                [50.10, 19.55], [50.23, 19.16], [50.70, 18.70], [51.15, 18.08],
                [51.72, 18.12], [52.10, 17.85], [52.48, 18.30], [52.90, 18.85],
                [53.05, 19.7], [53.15, 20.6], [53.6, 21.8], [54.2, 22.9]
            ]
        },
        {
            id: 'austriacki',
            name: 'Zabór austriacki',
            labelPos: [49.90, 21.10],
            color: '#d97706',
            patId: 'pat-zabor-austriacki',
            coords: [
                [48.5, 18.2], [49.40, 18.85], [50.02, 19.05], [50.23, 19.16],
                [50.10, 19.55], [50.14, 20.30], [50.38, 21.05], [50.68, 21.75],
                [50.56, 22.38], [50.45, 23.25], [50.32, 24.15], [49.8, 25.6], [48.2, 25.6]
            ]
        }
    ];
    const TROJKAT_TRZECH_CESARZY = [50.2286, 19.1567];

    // Trzy unikalne granice między zaborami (rysowane pojedynczo bez nakładania się przerywanych obrysów)
    const ZABORY_BORDERS = [
        [
            [55.6, 23.0], [54.2, 22.9], [53.6, 21.8], [53.15, 20.6],
            [53.05, 19.7], [52.90, 18.85], [52.48, 18.30], [52.10, 17.85],
            [51.72, 18.12], [51.15, 18.08], [50.70, 18.70], [50.23, 19.16]
        ],
        [
            [50.23, 19.16], [50.10, 19.55], [50.14, 20.30], [50.38, 21.05],
            [50.68, 21.75], [50.56, 22.38], [50.45, 23.25], [50.32, 24.15], [49.8, 25.6]
        ],
        [
            [50.23, 19.16], [50.02, 19.05], [49.40, 18.85], [48.5, 18.2]
        ]
    ];

    // Orientacyjna nakładka historyczna: II Rzeczpospolita (VIII 1939) oraz podział okupacyjny (IX 1939 – VI 1941)
    // Wspólne łańcuchy graniczne zapewniają brak luk i nakładania się stref.
    const WW2_WEST_TO_NORTH_BORDER = [
        [49.52, 18.85], [49.68, 18.58], [49.88, 18.38], [50.12, 18.45],
        [50.28, 18.84], [50.46, 18.74], [50.74, 18.62], [51.02, 18.14],
        [51.24, 17.78], [51.48, 17.28], [51.62, 16.82], [51.84, 16.38],
        [52.10, 15.88], [52.56, 15.84], [52.92, 16.38], [53.18, 16.92],
        [53.45, 17.25], [53.78, 17.48], [54.18, 17.74], [54.52, 17.96],
        [54.83, 18.12], [54.84, 18.40], [54.60, 18.81], [54.44, 18.56],
        [54.22, 18.28], [54.02, 18.68], [53.88, 18.86], [53.62, 18.92],
        [53.36, 19.35], [53.20, 19.85], [53.22, 20.52], [53.38, 21.18],
        [53.52, 21.84]
    ];
    const WW2_SUWALKI_NORTH_BORDER = [
        [53.52, 21.84], [53.72, 22.32], [54.05, 22.74], [54.28, 22.82],
        [54.18, 23.35], [53.96, 23.52]
    ];
    const WW2_EAST_BORDER_NORTH_TO_SOUTH = [
        [53.96, 23.52], [54.35, 24.45], [54.78, 24.85], [55.18, 25.75],
        [55.65, 26.55], [55.82, 27.15], [55.62, 27.92], [55.10, 27.78],
        [54.52, 27.38], [53.82, 27.18], [53.15, 27.20], [52.42, 27.38],
        [51.72, 27.44], [51.02, 27.22], [50.42, 26.75], [49.90, 26.22],
        [49.28, 26.20], [48.54, 26.44], [48.32, 25.68], [48.05, 25.05],
        [47.76, 24.92], [48.18, 24.38], [48.62, 23.55], [48.92, 22.92],
        [49.08, 22.56]
    ];
    const WW2_SOUTH_BORDER_EAST_TO_WEST = [
        [49.08, 22.56], [49.22, 22.05], [49.42, 21.42], [49.38, 20.88],
        [49.22, 20.15], [49.38, 19.62], [49.55, 19.45]
    ];
    const WW2_SOUTH_WEST_TAIL = [
        [49.55, 19.45], [49.42, 19.12], [49.52, 18.85]
    ];
    const WW2_GG_WEST_BORDER = [
        [53.23, 21.88], [53.05, 21.52], [52.72, 21.18], [52.43, 20.68],
        [52.28, 20.28], [52.10, 19.98], [51.84, 19.86], [51.50, 19.82],
        [51.14, 19.46], [50.85, 19.04], [50.48, 19.28], [50.10, 19.44],
        [49.76, 19.36], [49.55, 19.45]
    ];
    const WW2_RIBBENTROP_LINE = [
        [53.96, 23.52], [53.68, 22.98], [53.46, 22.62], [53.23, 21.88],
        [53.06, 21.74], [52.74, 22.14], [52.40, 22.84], [52.08, 23.65],
        [51.55, 23.56], [51.17, 23.81], [50.79, 24.02], [50.48, 24.22],
        [50.28, 23.52], [50.12, 22.82], [49.79, 22.77], [49.56, 22.21],
        [49.26, 22.58], [49.08, 22.56]
    ];

    const WW2_OUTER_BORDER = [
        ...WW2_WEST_TO_NORTH_BORDER,
        ...WW2_SUWALKI_NORTH_BORDER.slice(1),
        ...WW2_EAST_BORDER_NORTH_TO_SOUTH.slice(1),
        ...WW2_SOUTH_BORDER_EAST_TO_WEST.slice(1),
        ...WW2_SOUTH_WEST_TAIL.slice(1)
    ];

    const WW2_ZONES = [
        {
            id: 'rzesza',
            name: 'Ziemie wcielone\ndo III Rzeszy',
            shortName: 'Ziemie wcielone do III Rzeszy',
            labelPos: [51.92, 17.82],
            color: '#4338ca',
            patId: 'pat-ww2-rzesza',
            coords: [
                ...WW2_WEST_TO_NORTH_BORDER,
                ...WW2_SUWALKI_NORTH_BORDER.slice(1),
                ...WW2_RIBBENTROP_LINE.slice(1, 4),
                ...WW2_GG_WEST_BORDER.slice(1),
                ...WW2_SOUTH_WEST_TAIL.slice(1)
            ]
        },
        {
            id: 'gg',
            name: 'Generalne\nGubernatorstwo',
            shortName: 'Generalne Gubernatorstwo (1939–41)',
            labelPos: [51.34, 21.48],
            color: '#d97706',
            patId: 'pat-ww2-gg',
            coords: [
                ...WW2_GG_WEST_BORDER,
                ...WW2_SOUTH_BORDER_EAST_TO_WEST.slice().reverse().slice(1),
                ...WW2_RIBBENTROP_LINE.slice(3).reverse().slice(1)
            ]
        },
        {
            id: 'zsrr',
            name: 'Okupacja ZSRR\n(1939–1941)',
            shortName: 'Okupacja ZSRR (1939–1941)',
            labelPos: [52.35, 25.35],
            color: '#dc2626',
            patId: 'pat-ww2-zsrr',
            coords: [
                ...WW2_EAST_BORDER_NORTH_TO_SOUTH,
                ...WW2_RIBBENTROP_LINE.slice().reverse().slice(1)
            ]
        }
    ];

    const WW2_HISTORICAL_CITIES = [
        { id: 'wmg', name: 'W. M. Gdańsk', lat: 54.352, lng: 18.647, note: 'Wolne Miasto Gdańsk (1920–1939)' },
        { id: 'wilno', name: 'Wilno', lat: 54.687, lng: 25.279, note: 'Stolica woj. wileńskiego II RP' },
        { id: 'grodno', name: 'Grodno', lat: 53.688, lng: 23.826, note: 'Miasto powiatowe w woj. białostockim II RP' },
        { id: 'brzesc', name: 'Brześć n. Bugiem', lat: 52.098, lng: 23.734, note: 'Stolica woj. poleskiego II RP' },
        { id: 'lwow', name: 'Lwów', lat: 49.840, lng: 24.030, note: 'Stolica woj. lwowskiego II RP' },
        { id: 'tarnopol', name: 'Tarnopol', lat: 49.553, lng: 25.595, note: 'Stolica woj. tarnopolskiego II RP' },
        { id: 'stanislawow', name: 'Stanisławów', lat: 48.923, lng: 24.711, note: 'Stolica woj. stanisławowskiego II RP' }
    ];

    // Gotowe, użytkowe presety wyświetlania mapy (bez przeładowywania warstw)
    const VIEW_PRESETS = [
        {
            id: 'default',
            group: 'Ogólne i administracyjne',
            label: '1. Pełny przegląd (domyślny)',
            desc: 'Regiony etnograficzne (44), granice i nazwy województw oraz 30 największych miast.',
            sheetTitle: 'Polska — województwa i regiony etnograficzne',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojAreas: false, showWojBorders: true, showWojLabels: true,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'top30', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 100, woj: 100, etno: 100 }
            }
        },
        {
            id: 'woj-stolice',
            group: 'Ogólne i administracyjne',
            label: '2. Województwa i stolice',
            desc: 'Czysta mapa administracyjna: 16 województw i 18 stolic na neutralnym tle.',
            sheetTitle: 'Polska — województwa i miasta wojewódzkie',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojAreas: false, showWojBorders: true, showWojLabels: true,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 105, woj: 110, etno: 100 }
            }
        },
        {
            id: 'woj-kolorowe',
            group: 'Ogólne i administracyjne',
            label: '3. Województwa kolorowe i stolice',
            desc: '16 kolorowych województw z wyraźnymi granicami oraz 18 stolicami województw.',
            sheetTitle: 'Polska — województwa i miasta wojewódzkie',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojAreas: true,
                showWojBorders: true, showWojLabels: true,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 105, woj: 110, etno: 100 }
            }
        },
        {
            id: 'woj-powiaty',
            group: 'Ogólne i administracyjne',
            label: '4. Administracyjna z powiatami',
            desc: '16 województw, wewnętrzna siatka 380 powiatów oraz 18 stolic województw.',
            sheetTitle: 'Polska — podział na województwa i powiaty',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojAreas: false, showWojBorders: true, showWojLabels: true,
                showMacroBorders: false, showCountyGrid: true,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 100, woj: 110, etno: 100 }
            }
        },
        {
            id: 'etno-czyste',
            group: 'Etnografia i kultura',
            label: '5. Same regiony etnograficzne (44)',
            desc: 'Czysty podział na 44 regiony kulturowe — bez miast i granic administracyjnych.',
            sheetTitle: 'Polska — regiony etnograficzne (44)',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojAreas: false, showWojBorders: false, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: false, showCityLabels: false,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'regiony',
                opacityEtno: 88, saturationEtno: 105,
                fonts: { global: 100, city: 100, woj: 100, etno: 110 }
            }
        },
        {
            id: 'etno-szczegolowe',
            group: 'Etnografia i kultura',
            label: '6. Regiony rozszerzone (60) i makroregiony',
            desc: 'Szczegółowy podział na 60 regionów spięty grubymi granicami 6 makroregionów.',
            sheetTitle: 'Polska — regiony etnograficzne (podział rozszerzony, 60)',
            config: {
                theme: 'screen', subdivisionMode: 'extended',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojAreas: false, showWojBorders: false, showWojLabels: false,
                showMacroBorders: true, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: false, showCityLabels: false,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'regiony',
                opacityEtno: 86, saturationEtno: 100,
                fonts: { global: 95, city: 100, woj: 100, etno: 95 }
            }
        },
        {
            id: 'etno-makro',
            group: 'Etnografia i kultura',
            label: '7. Regiony, makroregiony i stolice',
            desc: '44 regiony w 6 makroregionach z 18 stolicami jako dyskretnym odniesieniem.',
            sheetTitle: 'Polska — makroregiony i regiony etnograficzne',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojAreas: false, showWojBorders: false, showWojLabels: false,
                showMacroBorders: true, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'regiony',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 90, woj: 100, etno: 105 }
            }
        },
        {
            id: 'etno-skanseny',
            group: 'Etnografia i kultura',
            label: '8. Skanseny i muzea ludowe (27)',
            desc: '27 skansenów z czytelnymi podpisami na pastelowym tle regionów (bez zbędnych nazw).',
            sheetTitle: 'Polska — skanseny i muzea na wolnym powietrzu',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: false,
                showWojAreas: false, showWojBorders: true, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: false,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: true, showSkansenLabels: true,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'regiony',
                opacityEtno: 62, saturationEtno: 85,
                fonts: { global: 95, city: 100, woj: 100, etno: 100 }
            }
        },
        {
            id: 'fizyczno-geogr',
            group: 'Geografia i historia',
            label: '9. Rzeki, góry i siatka geograficzna',
            desc: 'Główne rzeki z łukowymi nazwami, pasma górskie, siatka co 1° i stolice na tle woj.',
            sheetTitle: 'Polska — główne rzeki, pasma górskie i miasta wojewódzkie',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojAreas: false, showWojBorders: true, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: true, showRiverCurved: true,
                showMountains: true, showGraticule: true, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 95, woj: 100, etno: 100 }
            }
        },
        {
            id: 'zabory-1914',
            group: 'Geografia i historia',
            label: '10. Zabory (1914) vs obecne granice',
            desc: 'Orientacyjne granice trzech zaborów na tle współczesnych województw i 18 stolic.',
            sheetTitle: 'Polska — granice zaborów (1914) na tle współczesnych województw',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojAreas: false, showWojBorders: true, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: true, showZaboryLabels: true,
                showWw2: false, showWw2Labels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 95, woj: 100, etno: 100 }
            }
        },
        {
            id: 'ww2-1939',
            group: 'Geografia i historia',
            label: '11. II RP (1939) i podział okupacyjny',
            desc: 'Granice II RP (VIII 1939), podział okupacyjny (1939–1941), linia Ribbentrop–Mołotow i dawne miasta Kresów.',
            sheetTitle: 'Polska — granice II RP (1939) i podział okupacyjny (1939–1941)',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojAreas: false, showWojBorders: true, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: true, showRiverCurved: false,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                showWw2: true, showWw2Labels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 95, woj: 100, etno: 100 }
            }
        },
        {
            id: 'druk-kolor',
            group: 'Wydruk i sprawdzian',
            label: '12. Druk kolor (pastelowy)',
            desc: 'Oszczędny tusz, czcionka szeryfowa, 44 regiony, granice woj. i stolice (bez nazw woj.).',
            sheetTitle: 'Polska — regiony etnograficzne i granice województw',
            config: {
                theme: 'print-color', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojAreas: false, showWojBorders: true, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'regiony',
                opacityEtno: 75, saturationEtno: 90,
                fonts: { global: 100, city: 95, woj: 100, etno: 100 }
            }
        },
        {
            id: 'druk-bw',
            group: 'Wydruk i sprawdzian',
            label: '13. Druk czarno-biały (B&W)',
            desc: 'Wektorowe kreskowania SVG, 44 regiony, granice woj. i stolice pod drukarkę laserową.',
            sheetTitle: 'Polska — regiony etnograficzne (wersja czarno-biała)',
            config: {
                theme: 'print-bw', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojAreas: false, showWojBorders: true, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'regiony',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 95, woj: 100, etno: 95 }
            }
        },
        {
            id: 'konturowa',
            group: 'Wydruk i sprawdzian',
            label: '14. Konturówka (sprawdzian, bez nazw)',
            desc: 'Czarno-biała mapa konturowa: tylko granice 16 województw i kropki 18 stolic.',
            sheetTitle: 'Polska — mapa konturowa województw',
            config: {
                theme: 'print-bw', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojAreas: false, showWojBorders: true, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: false,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: false, showZaboryLabels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 100, woj: 100, etno: 100 }
            }
        }
    ];
    const BUILT_IN_SHEET_TITLES = new Set(['', 'Mapa Polski', ...VIEW_PRESETS.map(p => p.sheetTitle)]);

    // Krótsze nazwy bazowe dla podziału rozszerzonego (uniknięcie dublowania zakresów)
    const EXTENDED_BASE_NAMES = {
        pomorze_zach: 'Pomorze Zachodnie',
        chelminska: 'Ziemia Chełmińska',
        kaliskie: 'Ziemia Kaliska',
        kurpie: 'Kurpie Zielone',
        mazowsze_pln: 'Mazowsze Płockie',
        sieradzkie: 'Ziemia Sieradzka',
        piotrkowskie: 'Piotrkowskie',
        czestochowskie: 'Ziemia Częstochowska',
        krakowiacy: 'Krakowiacy Zachodni',
        pogorzanie: 'Pogórzanie',
        rzeszowiacy: 'Rzeszowiacy'
    };

    global.MAP_DATA = Object.freeze({
        WOJ_URLS,
        POW_URLS,
        NEIGHBOR_SOURCES,
        STORAGE_KEY,
        POLAND_BOUNDS,
        AUTHOR_CREDIT_PRINT,
        NEIGHBOR_PAIR_SPECS,
        BALTIC_STATES,
        TERYT_TO_WOJ,
        WOJ_COLORS,
        MACROREGIONS,
        STD_REGIONS,
        EXTRA_REGIONS,
        EXTENDED_BASE_NAMES,
        POWIAT_REGION_MAP,
        EXTENDED_COUNTY_OVERRIDES,
        REGION_DETAILS,
        SKANSENY,
        CITY_ZOOM_THRESHOLDS,
        CITIES,
        RIVERS,
        MOUNTAINS,
        CONTEXT_LABELS,
        ZABORY,
        ZABORY_BORDERS,
        TROJKAT_TRZECH_CESARZY,
        WW2_OUTER_BORDER,
        WW2_GG_WEST_BORDER,
        WW2_RIBBENTROP_LINE,
        WW2_ZONES,
        WW2_HISTORICAL_CITIES,
        VIEW_PRESETS,
        BUILT_IN_SHEET_TITLES
    });
})(window);

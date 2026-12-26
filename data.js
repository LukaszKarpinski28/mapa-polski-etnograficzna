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

    // 42 miasta (18 stolic województw, 30 największych, 12 ośrodków etno./historycznych)
    const CITIES = [
        { name: 'Warszawa', lat: 52.2297, lng: 21.0122, pop: '1,86 mln', woj: 'mazowieckie', tier: 1, cap: true, prio: 100 },
        { name: 'Kraków', lat: 50.0647, lng: 19.9450, pop: '805 tys.', woj: 'małopolskie', tier: 1, cap: true, prio: 96 },
        { name: 'Wrocław', lat: 51.1079, lng: 17.0385, pop: '674 tys.', woj: 'dolnośląskie', tier: 1, cap: true, prio: 94 },
        { name: 'Łódź', lat: 51.7592, lng: 19.4560, pop: '658 tys.', woj: 'łódzkie', tier: 1, cap: true, prio: 93 },
        { name: 'Poznań', lat: 52.4064, lng: 16.9252, pop: '541 tys.', woj: 'wielkopolskie', tier: 1, cap: true, prio: 92 },
        { name: 'Gdańsk', lat: 54.3520, lng: 18.6466, pop: '486 tys.', woj: 'pomorskie', tier: 1, cap: true, prio: 91 },
        { name: 'Szczecin', lat: 53.4285, lng: 14.5528, pop: '391 tys.', woj: 'zachodniopomorskie', tier: 1, cap: true, prio: 89 },
        { name: 'Lublin', lat: 51.2465, lng: 22.5684, pop: '331 tys.', woj: 'lubelskie', tier: 1, cap: true, prio: 88 },
        { name: 'Bydgoszcz', lat: 53.1235, lng: 18.0084, pop: '330 tys.', woj: 'kujawsko-pomorskie', tier: 1, cap: true, prio: 87 },
        { name: 'Białystok', lat: 53.1325, lng: 23.1688, pop: '292 tys.', woj: 'podlaskie', tier: 1, cap: true, prio: 86 },
        { name: 'Katowice', lat: 50.2649, lng: 19.0238, pop: '280 tys.', woj: 'śląskie', tier: 1, cap: true, prio: 85 },
        { name: 'Rzeszów', lat: 50.0412, lng: 21.9991, pop: '197 tys.', woj: 'podkarpackie', tier: 1, cap: true, prio: 83 },
        { name: 'Toruń', lat: 53.0138, lng: 18.5984, pop: '195 tys.', woj: 'kujawsko-pomorskie', tier: 1, cap: true, prio: 82 },
        { name: 'Kielce', lat: 50.8661, lng: 20.6286, pop: '183 tys.', woj: 'świętokrzyskie', tier: 1, cap: true, prio: 81 },
        { name: 'Olsztyn', lat: 53.7784, lng: 20.4801, pop: '168 tys.', woj: 'warmińsko-mazurskie', tier: 1, cap: true, prio: 80 },
        { name: 'Zielona Góra', lat: 51.9356, lng: 15.5062, pop: '139 tys.', woj: 'lubuskie', tier: 1, cap: true, prio: 78 },
        { name: 'Opole', lat: 50.6751, lng: 17.9213, pop: '126 tys.', woj: 'opolskie', tier: 1, cap: true, prio: 77 },
        { name: 'Gorzów Wielkopolski', lat: 52.7325, lng: 15.2369, pop: '116 tys.', woj: 'lubuskie', tier: 1, cap: true, prio: 76 },
        // Top 30
        { name: 'Gdynia', lat: 54.5189, lng: 18.5305, pop: '242 tys.', woj: 'pomorskie', tier: 2, cap: false, prio: 74 },
        { name: 'Częstochowa', lat: 50.8118, lng: 19.1203, pop: '208 tys.', woj: 'śląskie', tier: 2, cap: false, prio: 73 },
        { name: 'Radom', lat: 51.4027, lng: 21.1471, pop: '197 tys.', woj: 'mazowieckie', tier: 2, cap: false, prio: 72 },
        { name: 'Sosnowiec', lat: 50.2863, lng: 19.1041, pop: '189 tys.', woj: 'śląskie', tier: 2, cap: false, prio: 68 },
        { name: 'Gliwice', lat: 50.2945, lng: 18.6714, pop: '171 tys.', woj: 'śląskie', tier: 2, cap: false, prio: 67 },
        { name: 'Zabrze', lat: 50.3249, lng: 18.7857, pop: '155 tys.', woj: 'śląskie', tier: 2, cap: false, prio: 63 },
        { name: 'Bielsko-Biała', lat: 49.8224, lng: 19.0584, pop: '166 tys.', woj: 'śląskie', tier: 2, cap: false, prio: 69 },
        { name: 'Bytom', lat: 50.3484, lng: 18.9157, pop: '149 tys.', woj: 'śląskie', tier: 2, cap: false, prio: 61 },
        { name: 'Rybnik', lat: 50.0971, lng: 18.5463, pop: '131 tys.', woj: 'śląskie', tier: 2, cap: false, prio: 64 },
        { name: 'Tychy', lat: 50.1372, lng: 18.9664, pop: '123 tys.', woj: 'śląskie', tier: 2, cap: false, prio: 60 },
        { name: 'Elbląg', lat: 54.1561, lng: 19.4045, pop: '113 tys.', woj: 'warmińsko-mazurskie', tier: 2, cap: false, prio: 70 },
        { name: 'Płock', lat: 52.5463, lng: 19.7065, pop: '112 tys.', woj: 'mazowieckie', tier: 2, cap: false, prio: 71 },
        // + Ośrodki etnograficzne / historyczne (42)
        { name: 'Tarnów', lat: 50.0121, lng: 20.9858, pop: '104 tys.', woj: 'małopolskie', tier: 3, cap: false, prio: 56 },
        { name: 'Kalisz', lat: 51.7611, lng: 18.0910, pop: '94 tys.', woj: 'wielkopolskie', tier: 3, cap: false, prio: 58 },
        { name: 'Koszalin', lat: 54.1944, lng: 16.1722, pop: '106 tys.', woj: 'zachodniopomorskie', tier: 3, cap: false, prio: 57 },
        { name: 'Nowy Sącz', lat: 49.6218, lng: 20.6970, pop: '80 tys.', woj: 'małopolskie', tier: 3, cap: false, prio: 55 },
        { name: 'Gniezno', lat: 52.5349, lng: 17.5826, pop: '64 tys.', woj: 'wielkopolskie', tier: 3, cap: false, prio: 59 },
        { name: 'Zamość', lat: 50.7231, lng: 23.2520, pop: '59 tys.', woj: 'lubelskie', tier: 3, cap: false, prio: 55 },
        { name: 'Przemyśl', lat: 49.7839, lng: 22.7678, pop: '56 tys.', woj: 'podkarpackie', tier: 3, cap: false, prio: 54 },
        { name: 'Łomża', lat: 53.1781, lng: 22.0594, pop: '60 tys.', woj: 'podlaskie', tier: 3, cap: false, prio: 53 },
        { name: 'Suwałki', lat: 54.1115, lng: 22.9308, pop: '68 tys.', woj: 'podlaskie', tier: 3, cap: false, prio: 54 },
        { name: 'Łowicz', lat: 52.1057, lng: 19.9447, pop: '26 tys.', woj: 'łódzkie', tier: 3, cap: false, prio: 52 },
        { name: 'Sandomierz', lat: 50.6826, lng: 21.7490, pop: '22 tys.', woj: 'świętokrzyskie', tier: 3, cap: false, prio: 52 },
        { name: 'Zakopane', lat: 49.2992, lng: 19.9496, pop: '25 tys.', woj: 'małopolskie', tier: 3, cap: false, prio: 53 }
    ];

    // Główne rzeki Polski (uproszczone, wygładzone przebiegi)
    const RIVERS = [
        { id: 'wisla', name: 'Wisła', coords: [[49.62,18.90],[49.84,19.01],[50.03,19.44],[50.06,19.95],[50.25,20.66],[50.45,21.14],[50.68,21.75],[51.07,21.82],[51.32,21.96],[51.63,21.63],[52.00,21.21],[52.24,21.02],[52.44,20.69],[52.54,19.70],[52.66,19.08],[53.01,18.60],[53.15,18.17],[53.49,18.75],[53.78,18.88],[54.14,18.85],[54.36,18.95]] },
        { id: 'odra', name: 'Odra', coords: [[49.95,18.30],[50.10,18.23],[50.36,18.14],[50.67,17.92],[50.86,17.47],[51.11,17.04],[51.31,16.45],[51.66,16.08],[51.80,15.72],[52.04,15.10],[52.35,14.55],[52.84,14.15],[53.43,14.55],[53.85,14.48]] },
        { id: 'warta', name: 'Warta', coords: [[50.52,19.42],[50.82,19.12],[51.10,18.80],[51.60,18.73],[51.90,18.62],[52.22,18.25],[52.14,17.56],[52.41,16.93],[52.71,16.38],[52.73,15.24],[52.59,14.65]] },
        { id: 'bug', name: 'Bug', coords: [[50.50,24.18],[50.81,24.06],[51.14,23.80],[51.55,23.56],[52.08,23.62],[52.31,23.16],[52.42,22.58],[52.66,22.02],[52.52,21.08]] },
        { id: 'narew', name: 'Narew', coords: [[52.92,23.75],[53.15,23.02],[53.18,22.06],[53.08,21.57],[52.72,21.09],[52.45,20.72]] },
        { id: 'san', name: 'San', coords: [[49.10,22.72],[49.47,22.33],[49.58,22.21],[49.79,22.77],[50.02,22.68],[50.28,22.42],[50.44,22.14],[50.70,21.85]] },
        { id: 'notec', name: 'Noteć', coords: [[52.84,18.22],[53.13,17.60],[53.06,16.75],[52.86,16.12],[52.74,15.42]] },
        { id: 'pilica', name: 'Pilica', coords: [[50.48,19.72],[50.85,19.95],[51.31,20.02],[51.53,20.01],[51.77,20.52],[51.86,21.28]] }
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
                showWojBorders: true, showWojLabels: true,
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
            label: '3. Administracyjna z powiatami',
            desc: '16 województw, wewnętrzna siatka 380 powiatów oraz 18 stolic województw.',
            sheetTitle: 'Polska — podział na województwa i powiaty',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojBorders: true, showWojLabels: true,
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
            label: '4. Same regiony etnograficzne (44)',
            desc: 'Czysty podział na 44 regiony kulturowe — bez miast i granic administracyjnych.',
            sheetTitle: 'Polska — regiony etnograficzne (44)',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojBorders: false, showWojLabels: false,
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
            label: '5. Regiony rozszerzone (60) i makroregiony',
            desc: 'Szczegółowy podział na 60 regionów spięty grubymi granicami 6 makroregionów.',
            sheetTitle: 'Polska — regiony etnograficzne (podział rozszerzony, 60)',
            config: {
                theme: 'screen', subdivisionMode: 'extended',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojBorders: false, showWojLabels: false,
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
            label: '6. Regiony, makroregiony i stolice',
            desc: '44 regiony w 6 makroregionach z 18 stolicami jako dyskretnym odniesieniem.',
            sheetTitle: 'Polska — makroregiony i regiony etnograficzne',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojBorders: false, showWojLabels: false,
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
            label: '7. Skanseny i muzea ludowe (27)',
            desc: '27 skansenów z czytelnymi podpisami na pastelowym tle regionów (bez zbędnych nazw).',
            sheetTitle: 'Polska — skanseny i muzea na wolnym powietrzu',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: false,
                showWojBorders: true, showWojLabels: false,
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
            label: '8. Rzeki, góry i siatka geograficzna',
            desc: 'Główne rzeki z łukowymi nazwami, pasma górskie, siatka co 1° i stolice na tle woj.',
            sheetTitle: 'Polska — główne rzeki, pasma górskie i miasta wojewódzkie',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojBorders: true, showWojLabels: false,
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
            label: '9. Zabory (1914) vs obecne granice',
            desc: 'Orientacyjne granice trzech zaborów na tle współczesnych województw i 18 stolic.',
            sheetTitle: 'Polska — granice zaborów (1914) na tle współczesnych województw',
            config: {
                theme: 'screen', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojBorders: true, showWojLabels: false,
                showMacroBorders: false, showCountyGrid: false,
                cityPreset: 'capitals', showCityDots: true, showCityLabels: true,
                showContext: true, showRivers: false, showRiverCurved: true,
                showMountains: false, showGraticule: false, showNorthArrow: true,
                showSkanseny: false, showSkansenLabels: false,
                showZabory: true, showZaboryLabels: true,
                labelPriority: 'miasta',
                opacityEtno: 82, saturationEtno: 100,
                fonts: { global: 100, city: 95, woj: 100, etno: 100 }
            }
        },
        {
            id: 'druk-kolor',
            group: 'Wydruk i sprawdzian',
            label: '10. Druk kolor (pastelowy)',
            desc: 'Oszczędny tusz, czcionka szeryfowa, 44 regiony, granice woj. i stolice (bez nazw woj.).',
            sheetTitle: 'Polska — regiony etnograficzne i granice województw',
            config: {
                theme: 'print-color', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojBorders: true, showWojLabels: false,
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
            label: '11. Druk czarno-biały (B&W)',
            desc: 'Wektorowe kreskowania SVG, 44 regiony, granice woj. i stolice pod drukarkę laserową.',
            sheetTitle: 'Polska — regiony etnograficzne (wersja czarno-biała)',
            config: {
                theme: 'print-bw', subdivisionMode: 'standard',
                showEtnoAreas: true, showEtnoLabels: true,
                showWojBorders: true, showWojLabels: false,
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
            label: '12. Konturówka (sprawdzian, bez nazw)',
            desc: 'Czarno-biała mapa konturowa: tylko granice 16 województw i kropki 18 stolic.',
            sheetTitle: 'Polska — mapa konturowa województw',
            config: {
                theme: 'print-bw', subdivisionMode: 'standard',
                showEtnoAreas: false, showEtnoLabels: false,
                showWojBorders: true, showWojLabels: false,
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
        MACROREGIONS,
        STD_REGIONS,
        EXTRA_REGIONS,
        EXTENDED_BASE_NAMES,
        POWIAT_REGION_MAP,
        EXTENDED_COUNTY_OVERRIDES,
        REGION_DETAILS,
        SKANSENY,
        CITIES,
        RIVERS,
        MOUNTAINS,
        CONTEXT_LABELS,
        ZABORY,
        ZABORY_BORDERS,
        TROJKAT_TRZECH_CESARZY,
        VIEW_PRESETS,
        BUILT_IN_SHEET_TITLES
    });
})(window);

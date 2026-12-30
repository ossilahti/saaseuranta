# Sääseuranta

[Avaa Sääseuranta](https://ossilahti.github.io/saaseuranta/)

Selaa Karjanlahden (Kauhava) ja Lankamaan (Laukaa) säähistoriaa puhelimella. Vaihda kylää vasemmasta yläkulmasta. Selain muistaa viimeksi valitun kylän.

## Säähistoria

- **Päivä** avaa tämän kalenteripäivän säähistorian vuodesta 1990. Napauta päivämäärää ja valitse toinen päivä tai selaa nuolilla. Karkauspäivää verrataan vain karkauspäiviin.
- **Vaihda** näyttää seuraavan poiminnan lämpötilasta tai sateesta. Ensimmäinen poiminta kertoo, minkä vuoden keskilämpötila poikkesi eniten saman kalenteripäivän keskiarvosta. Mukana ovat vain saatavilla olevat menneet päivät.
- Napauta kaavion pylvästä tai liu'uta sormea sen yli nähdäksesi vuoden tiedot. **Päivän ennätykset** näyttää myös tasatulokset. Vuosivertailun voi järjestää esimerkiksi sateisimmasta alkaen. Tämän päivän ennuste näkyy omalla rivillään.
- **Kuukausi** näyttää sademäärän, päivien keskilämpötilojen keskiarvon ja yksittäiset päivät vuodesta 1940 alkaen.
- **Ennätykset** näyttää suurimman vuorokausisateen, korkeimman ja matalimman vuorokauden keskilämpötilan sekä lämpötilan ääriarvot koko saatavilla olevalta jaksolta vuodesta 1990. Ajanjakso, kattavuus ja tasatulokset näkyvät sivulla.

**Ennuste** avautuu myös oikean yläkulman lämpötilasta. **Tuntiennuste** näyttää seuraavan vuorokauden yhden tai kolmen tunnin välein. **10 päivää** avaa päiväennusteet. Napauta päiväriviä nähdäksesi myös puuskat, päivän pituuden ja tarkemman ennusteen kolmen tunnin välein. Sade kertoo seuraavan kolmen tunnin kertymän. Tuuli ja lämpötila kuvaavat rivin kellonaikaa.

### Lumensyvyys

Lokakuusta toukokuuhun sivu näyttää [Ilmatieteen laitoksen](https://www.ilmatieteenlaitos.fi/lumensyvyyden-mittaus) lumensyvyyshavaintoja vuodesta 1990. Kyse on maassa olevan lumen paksuudesta havaintoaseman kohdalla. Etäisyydet on pyöristetty kylien koordinaateista. Aseman ja kylän lumitilanteet voivat erota toisistaan.

| Kylä        | Havaintoasema ja FMISID           | Etäisyys | Vertailujakso |
| ----------- | --------------------------------- | -------: | ------------- |
| Karjanlahti | Kauhava lentokenttä 101503        |     6 km | 1990 alkaen   |
| Lankamaa    | Laukaa Äijälä Hyyppäänmäki 101558 |    15 km | 1990–2004     |
| Lankamaa    | Jyväskylä lentoasema 137208       |    26 km | 2005 alkaen   |

Laukaan vanhan aseman viimeinen täysi kalenterivuosi on 2004. Vertailu siirtyy vuoden 2005 alusta Jyväskylän lentoasemalle. Ennätykset esitetään kummallekin asemalle omalta vertailujaksolta. Asemasarjojen välillä voi olla eroja myös mittauspaikan tai -menetelmän vuoksi.

**Päivä** näyttää lumihavainnon kyseiseltä päivältä aiempina vuosina. Viimeisen sarakkeen valikosta voi vaihtaa lumensyvyyden tilalle alimman ja ylimmän lämpötilan. Ennusterivillä ei näytetä lumihavaintoa. Yhteenvedossa näytetään tuorein enintään kolmen päivän ikäinen havainto päivämäärineen. **Kuukausi → Lumi** näyttää päivittäiset havainnot erillään sääarvioista, jotka valmistuvat eri tahdissa.

Lähde on Ilmatieteen laitoksen avoin data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Vuorokausiarvo snow](https://opendata.fmi.fi/meta?observableProperty=observation&param=snow&language=eng) ilmoitetaan senttimetreinä. Lähteen −1 merkitään lumettomaksi, 0 näytetään arvona 0 cm ja puuttuva tieto viivana. Aikaleimoja käytetään päivien kohdistamiseen. Vuosiin ei lisätä arvioita havaintokatkojen kohdalle.

- `python3 -B scripts/snow.py` hakee vuosien 1990–2025 arkistotiedostot FMI:n WFS-palvelusta. Selain hakee myöhemmät vuodet samasta lähteestä.
- `python3 -B scripts/verify_snow.py` vertaa huippupäiviä, karkauspäiviä ja muita otospäiviä erillisiin päiväkohtaisiin FMI-hakuihin.

## Julkaisu GitHub Pagesissa

1. Avaa [repon Pages-asetukset](https://github.com/ossilahti/saaseuranta/settings/pages).
2. Valitse **Source**-valikosta **Deploy from a branch**.
3. Valitse haara `main` ja kansio `/ (root)`. Paina **Save**.

GitHub Pages julkaisee jatkossa muutokset automaattisesti. Erillistä rakennusvaihetta tai API-avaimia ei tarvita.

## Paikallinen käyttö

Käynnistä repon juuresta `python3 -m http.server 3031` ja avaa http://localhost:3031/.

## Tiedot

Sivu hakee kylien yleisten koordinaattien perusteella tiedot suoraan [Open-Meteosta](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Käyttö on tarkoitettu ei-kaupalliseen käyttöön [maksuttoman rajapinnan rajoissa](https://open-meteo.com/en/pricing). Aika näytetään Suomen ajassa.

Nykytila ja ennuste perustuvat säämalleihin. Sateen ja lämpötilan historia perustuu alueelliseen uusanalyysiin ja voi poiketa yksittäisen havaintoaseman mittauksista. Kuukauden yhteenvedossa ovat vain saatavilla olevat kokonaiset päivät. Tuntiennusteen sadeprosentti kertoo sateen todennäköisyyden, päiväennusteen millimetrit vuorokauden sademäärän.

### Historian lähde ja tarkistus

[Open-Meteon arkistosta](https://open-meteo.com/en/docs/historical-weather-api) haetaan ECMWF:n ERA5-Seamless-aineiston päivittäiset arvot. ERA5-Landin lämpötilaruudukon erotuskyky on noin 11 km ja ERA5:n saderuudukon noin 25 km. Vuosina 1940–1949 molemmat suureet tulevat ERA5:stä. Lämpötilat perustuvat tuntitietoihin ja sademäärä sisältää lumen vesiarvon. Luvut ovat alueellisia arvioita. Asemakohtaiset ja paikalliset ääriarvot voivat poiketa niistä huomattavasti.

| Paikka      | Leveysaste | Pituusaste |
| ----------- | ---------: | ---------: |
| Karjanlahti |    63.1509 |   23.15083 |
| Lankamaa    |   62.42364 |    26.1855 |

Vuosien 1990–2025 täydet päiväsarjat ovat `data`-kansiossa. Tiedostojen `source` sisältää alkuperäisen hakulinkin. Selain hakee jatkon 1.1.2026 alkaen samalla mallilla. Uusimmat tiedot tulevat usean päivän viiveellä. Tänään ja ennuste jäävät aina ennätysten ulkopuolelle. Päivä hyväksytään vain, jos kaikki neljä arvoa ovat saatavilla, sade on vähintään nolla ja keskilämpötila on ääriarvojen välissä. Puuttuvaa tietoa ei korvata nollalla.

- `node scripts/verify_facts.cjs` tarkistaa molempien kylien kaikki 366 kalenteripäivää, poimintojen arvot ja korostetut vuodet tasatuloksineen vuosien 1990–2025 arkistoista.
- `python3 -B scripts/verify.py` tarkistaa arkiston kattavuuden ja vertaa ennätyspäiviä ja otospäiviä erillisiin päiväkohtaisiin lähdehakuihin.
- `python3 -B scripts/archive.py` hakee arkistot uudelleen. Lähde voi tarkentua jälkikäteen.

Sisältää muokattua Copernicus Climate Change Service -aineistoa (ERA5 ja ERA5-Land, ECMWF, [Open-Meteo](https://open-meteo.com/)). Euroopan komissio ja ECMWF eivät vastaa tietojen käytöstä.

## Puhelinnäkymä

<img src="docs/puhelin.png" width="340" alt="Sääseuranta puhelimella, esimerkkikuva Karjanlahden säästä">
<img src="docs/ennatykset.png" width="320" alt="Karjanlahden alueellisen sääaineiston ennätykset">

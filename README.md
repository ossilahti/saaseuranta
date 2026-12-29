# Sääseuranta

[Avaa Sääseuranta](https://ossilahti.github.io/saaseuranta/)

Puhelimelle suunniteltu sääsivu Karjanlahdelle (Kauhava) ja Lankamaalle (Laukaa). Sivulla voi vaihtaa paikkaa, selata seuraavaa vuorokautta yhden tai kolmen tunnin välein ja tutkia kymmenen päivän ennustetta sekä menneiden kuukausien säätä.

Selain muistaa viimeksi valitun kylän. Päiväriviä napauttamalla näet myös puuskat, päivän pituuden ja tarkemman ennusteen kolmen tunnin välein. Taulukon sade kertoo koko seuraavan kolmen tunnin kertymän. Tuuli ja lämpötila kuvaavat rivin kellonaikaa.

## Säähistoria

- **Tämä päivä** vertaa samaa kalenteripäivää vuodesta 1990 alkaen. Karkauspäivää verrataan vain karkauspäiviin. Ennuste pysyy omalla rivillään järjestyksestä riippumatta.
- **Kuukausi** näyttää sademäärän, päivien keskilämpötilojen keskiarvon ja yksittäiset päivät vuodesta 1940 alkaen.
- **Ennätykset** näyttää suurimman vuorokausisateen, korkeimman ja matalimman vuorokauden keskilämpötilan sekä lämpötilan ääriarvot koko saatavilla olevalta jaksolta vuodesta 1990. Ajanjakso, kattavuus ja tasatulokset näkyvät sivulla.

## Julkaisu GitHub Pagesissa

1. Avaa [repon Pages-asetukset](https://github.com/ossilahti/saaseuranta/settings/pages).
2. Valitse **Source**-valikosta **Deploy from a branch**.
3. Valitse haara `main` ja kansio `/ (root)`. Paina **Save**.

GitHub Pages julkaisee jatkossa muutokset automaattisesti. Erillistä rakennusvaihetta tai API-avaimia ei tarvita.

## Paikallinen käyttö

Käynnistä repon juuresta `python3 -m http.server 3031` ja avaa http://localhost:3031/.

## Tiedot

Sivu hakee kylien yleisten koordinaattien perusteella tiedot suoraan [Open-Meteosta](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Käyttö on tarkoitettu ei-kaupalliseen käyttöön [maksuttoman rajapinnan rajoissa](https://open-meteo.com/en/pricing). Aika näytetään Suomen ajassa.

Nykytila ja ennuste perustuvat säämalleihin. Historia perustuu alueelliseen uusanalyysiin ja voi poiketa yksittäisen havaintoaseman mittauksista. Kuukauden yhteenvedossa ovat vain saatavilla olevat kokonaiset päivät. Tuntiennusteen sadeprosentti kertoo sateen todennäköisyyden, päiväennusteen millimetrit vuorokauden sademäärän.

### Historian lähde ja tarkistus

[Open-Meteon arkistosta](https://open-meteo.com/en/docs/historical-weather-api) haetaan ECMWF:n ERA5-Seamless-aineiston päivittäiset arvot. ERA5-Landin lämpötilaruudukon erotuskyky on noin 11 km ja ERA5:n saderuudukon noin 25 km. Vuosina 1940–1949 molemmat suureet tulevat ERA5:stä. Lämpötilat perustuvat tuntitietoihin ja sademäärä sisältää lumen vesiarvon. Luvut ovat alueellisia arvioita. Asemakohtaiset ja paikalliset ääriarvot voivat poiketa niistä huomattavasti.

| Paikka      | Leveysaste | Pituusaste |
| ----------- | ---------: | ---------: |
| Karjanlahti |    63.1509 |   23.15083 |
| Lankamaa    |   62.42364 |    26.1855 |

Vuosien 1990–2025 täydet päiväsarjat ovat `data`-kansiossa. Tiedostojen `source` sisältää alkuperäisen hakulinkin. Selain hakee jatkon 1.1.2026 alkaen samalla mallilla. Uusimmat tiedot tulevat usean päivän viiveellä. Tänään ja ennuste jäävät aina ennätysten ulkopuolelle. Päivä hyväksytään vain, jos kaikki neljä arvoa ovat saatavilla, sade on vähintään nolla ja keskilämpötila on ääriarvojen välissä. Puuttuvaa tietoa ei korvata nollalla.

- `python3 -B scripts/verify.py` tarkistaa arkiston kattavuuden ja vertaa ennätyspäiviä ja otospäiviä erillisiin päiväkohtaisiin lähdehakuihin.
- `python3 -B scripts/archive.py` hakee arkistot uudelleen. Lähde voi tarkentua jälkikäteen.

Sisältää muokattua Copernicus Climate Change Service -aineistoa (ERA5 ja ERA5-Land, ECMWF, [Open-Meteo](https://open-meteo.com/)). Euroopan komissio ja ECMWF eivät vastaa tietojen käytöstä.

## Puhelinnäkymä

<img src="docs/puhelin.png" width="340" alt="Sääseuranta puhelimella, esimerkkikuva Karjanlahden säästä">
<img src="docs/ennatykset.png" width="320" alt="Karjanlahden alueellisen sääaineiston ennätykset">

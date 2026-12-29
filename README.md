# Sääseuranta

Puhelimelle suunniteltu sääsivu Karjanlahdelle (Kauhava) ja Lankamaalle (Laukaa). Sivulla voi vaihtaa paikkaa, selata seuraavaa vuorokautta yhden tai kolmen tunnin välein ja tutkia kymmenen päivän ennustetta sekä menneiden kuukausien säätä.

## Julkaisu GitHub Pagesissa

1. Avaa [repon Pages-asetukset](https://github.com/ossilahti/saaseuranta/settings/pages).
2. Valitse **Source**-valikosta **Deploy from a branch**.
3. Valitse haara `main` ja kansio `/ (root)`. Paina **Save**.

Julkaisun valmistuttua sivun osoite on https://ossilahti.github.io/saaseuranta/. GitHub Pages julkaisee jatkossa muutokset automaattisesti. Erillistä rakennusvaihetta tai API-avaimia ei tarvita.

## Paikallinen käyttö

Käynnistä repon juuresta `python3 -m http.server 3031` ja avaa http://localhost:3031/.

## Tiedot

Sivu hakee kylien yleisten koordinaattien perusteella tiedot suoraan [Open-Meteosta](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Käyttö on tarkoitettu ei-kaupalliseen käyttöön [maksuttoman rajapinnan rajoissa](https://open-meteo.com/en/pricing). Aika näytetään Suomen ajassa.

Nykytila ja ennuste perustuvat säämalleihin. Historia perustuu alueelliseen uusanalyysiin ja voi poiketa yksittäisen havaintoaseman mittauksista. Kuukauden yhteenvedossa ovat vain saatavilla olevat kokonaiset päivät. Tuntiennusteen sadeprosentti kertoo sateen todennäköisyyden, päiväennusteen millimetrit vuorokauden sademäärän.

## Puhelinnäkymä

<img src="docs/puhelin.png" width="390" alt="Sääseuranta puhelimella, esimerkkikuva Karjanlahden säästä">

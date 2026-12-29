# Sääseuranta

Puhelimelle suunniteltu sääsivu Karjanlahdelle (Kauhava) ja Lankamaalle (Laukaa). Sivulla voi vaihtaa paikkaa, selata seuraavaa vuorokautta yhden tai kolmen tunnin välein ja tutkia kymmenen päivän ennustetta sekä menneiden kuukausien säätä.

## Julkaisu Cloudflare Pagesissa

1. Avaa [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) ja valitse **Create application**. Siirry alareunan **Get started**- tai **Continue to Pages** -linkistä Pagesiin.
2. Valitse **Import an existing Git repository**, sitten **GitHub**. Anna Cloudflarelle pääsy repoon **ossilahti/saaseuranta**.
3. Käytä alla olevia asetuksia ja valitse **Save and Deploy**.

| Asetus                 | Arvo          |
| ---------------------- | ------------- |
| Production branch      | `main`        |
| Framework preset       | None          |
| Build command          | Jätä tyhjäksi |
| Build output directory | `public`      |

Ympäristömuuttujia ei tarvita. Git-yhdistämisen jälkeen Pages julkaisee muutokset automaattisesti. [Cloudflaren ohje](https://developers.cloudflare.com/pages/get-started/git-integration/)

## Paikallinen käyttö

Käynnistä repon juuresta `python3 -m http.server 3031 --directory public` ja avaa http://localhost:3031/.

## Tiedot

Sivu hakee kylien yleisten koordinaattien perusteella tiedot suoraan [Open-Meteosta](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Käyttö on tarkoitettu ei-kaupalliseen käyttöön [maksuttoman rajapinnan rajoissa](https://open-meteo.com/en/pricing). Aika näytetään Suomen ajassa.

Nykytila ja ennuste perustuvat säämalleihin. Historia perustuu alueelliseen uusanalyysiin ja voi poiketa yksittäisen havaintoaseman mittauksista. Kuukauden yhteenvedossa ovat vain saatavilla olevat kokonaiset päivät. Tuntiennusteen sadeprosentti kertoo sateen todennäköisyyden, päiväennusteen millimetrit vuorokauden sademäärän.

## Puhelinnäkymä

<img src="docs/puhelin.png" width="390" alt="Sääseuranta puhelimella, esimerkkikuva Karjanlahden säästä">

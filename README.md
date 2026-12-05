# Jiný pohled

Česká stránka s jedním ověřeným údajem a krátkým skutečným příběhem na kliknutí.

Veřejný web je na https://miroslavreznik.github.io/jiny-pohled/.

## Obsah a zdroje

`messages.json` obsahuje všechny zprávy. Každá má stabilní `id`, titulek, číslo, vysvětlení, krátký příběh a samostatné odkazy na oba původní zdroje. Rok patří přímo do textu údaje, pokud ho zdroj uvádí. Texty jsou české parafráze reportáží, se zachováním jejich časového kontextu.

Při doplňování zachovejte existující identifikátory. Nové zprávy přidávejte s novými identifikátory. Rozpracované kolo si prohlížeč pamatuje v `localStorage` a nové položky doplní mezi zbývající zprávy. Při dalším kole se pořadí zamíchá.

## Úpravy a publikace

Stačí Node.js 22 nebo novější. Projekt používá standardní knihovnu Node a fonty uložené v repozitáři.

Po změně textů vygenerujte na Windows sdílecí obrázky. Generátor využívá PowerShell a System.Drawing.

```powershell
node scripts/share-images.mjs
npm run build
npm run preview
```

Náhled běží na http://127.0.0.1:4173/jiny-pohled/.

Commit do `main` spustí GitHub Actions. Workflow sestaví obsah `dist/` a publikuje ho na GitHub Pages. Složka `dist/` se do zdrojového repozitáře neukládá. Vygenerované PNG obrázky v `public/assets/share/` se commitují společně s obsahem, takže CI je může publikovat i na Linuxu.

Každý příběh má samostatnou statickou stránku `/pribeh/<id>/`. Titulek, text a Open Graph metadata jsou v původním HTML, aby byly dostupné čtenářům i robotům sociálních sítí. Tlačítko sdílení otevře nabídku zařízení, případně zkopíruje odkaz. Odkaz na LinkedIn otevře formulář příspěvku.

Fonty Instrument Serif a Barlow jsou pod licencí SIL Open Font License. Jejich licence jsou přiložené ve složce `scripts/fonts/`.

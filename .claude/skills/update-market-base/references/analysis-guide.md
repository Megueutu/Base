# Analysis guide (pt-BR)

The analysis is the only part of the repository written in Brazilian Portuguese.
It is site content: clear, sober, precise. File: `content/analysis/<run-id>.md`.

## Structure

```markdown
---
run_id: 2026-12-14
as_of: 2026-12-14
fx: { USD: 5.5000, EUR: 6.0000, date: 2026-12-11 }
---

# Mercado em <mês de ano>

## Resumo
Três a cinco frases com o que mudou e o que importa.

## Salários: Brasil, remoto e exterior
Comparação por ocupação; CLT × PJ × remoto em USD/EUR × contratação no exterior.

## Vagas
Volume e tendência, sempre dizendo o que cada número mede.

## Exposição à IA
O que os índices dizem, onde concordam e onde divergem.

## Formação
Exigência típica, alternativas (técnico, bootcamp, autodidata, certificações).

## Limitações desta rodada
Lacunas, fontes fracas, períodos de referência diferentes.

## Fontes
Lista das fontes usadas com link e data de acesso.
```

## Rules

- **Only numbers from `data/latest/market.json`.** Every figure carries its observation id
  in a footnote or bracket: `R$ 120 mil/ano [sal-2026-12-14-0003]`.
- No new arithmetic in the text. If a comparison needs a computed number (ratio,
  difference), add it to `tools/lib/build.js` so it is reproducible, then cite it.
- Say what each number measures: média de admissão CAGED ≠ salário médio da força de
  trabalho; vagas abertas ≠ contratações; remuneração total ≠ salário bruto.
- Brazilian formatting: `R$ 12.500`, `US$ 130 mil`, `€ 65 mil`, `4,5 %`, dates `14/12/2026`.
- `monthly_equiv_brl` is "equivalente mensal (anual ÷ 12)"; never call it salário mensal CLT.
- Exposure is not substitution: "X % das tarefas expostas", never "X % dos empregos vão acabar".
- When sources disagree, show the range and explain why (amostra, método, período).
- Mention the reference period whenever it differs from the run date by more than a year.
- Tone: analytical, no hype, no advice framed as certainty. Short paragraphs, tables for comparisons.

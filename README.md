# tribunal

A multi-perspective deliberation protocol for AI reasoning, built on structured adversarial roles: prosecutor, defense, journalist, academic.

## The problem

Asking a model to "consider multiple perspectives" usually produces a list of perspectives, politely summarized, none of which actually argued with each other. That's not deliberation, it's an inventory.

## What it does

tribunal assigns genuinely different roles — a prosecutor building the strongest case against a conclusion, a defense building the strongest case for it, a journalist checking what's actually verifiable versus asserted, an academic checking what the literature or precedent actually supports — and runs them against each other before a verdict forms. Not generic devil's-advocacy. Each role has a distinct job and a distinct standard of evidence it's applying.

## Part of a family

One of several reasoning-layer engines built around routing, scoring, and gating AI output on epistemic grounds. See [davidkirsch.me/builds](https://davidkirsch.me/builds) for how they fit together.

# Fact Trace

A source-grounded LLM factuality evaluation lab. The dataset consists of twelve original claims and six short NASA-based paraphrases across Mars, Europa, and Webb. The three verdicts are supported, contradicted, and insufficient evidence. The expected verdict and expected citation are graded jointly; insufficient evidence requires a null citation.

Run `python -m http.server 8000 --directory public` and open http://localhost:8000. Review claims manually or use the model prompt, then paste JSON for scoring. The example run is hand-authored. The site has no backend or external model dependency. Each packet links to the corresponding NASA material. Scores evaluate decisions against the supplied text and are not a general measure of model factuality.

Evidence Switch provides nine controlled scenarios. Changing or withholding one passage changes what the fixed claim is warranted to say. Altered passages are labeled as simulated and kept outside the scoring dataset. The scorecard includes a filterable expected-versus-submitted verdict matrix and separates missing evidence, direct contradictions, and citation mismatches.

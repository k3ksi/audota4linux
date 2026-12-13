# Agent skill

`SKILL.md` is the operational skill file an AI agent (Hermes Agent) loads when
working on this pedal: how to open the device, the command sequence that is
proven reliable, the blob/normalization formulas, and the concrete tone recipes
with their source logic. It is deliberately dense; the human-readable versions
of the same material are `../docs/PROTOCOL.md`, `../docs/FX.md` and
`../presets/README.md`.

Drop it into any agent with a skills mechanism (Hermes:
`~/.hermes/skills/audota-ame200-usb/SKILL.md`), or just paste it as context
into a general-purpose assistant before asking it to script the pedal.

`audota-ame200/` is the newer Hermes skill (`~/.hermes/skills/audota-ame200/`):
firmware V1.3.8 model encoding (amp idx/108, cab idx/75), verified Amp/Cab/A+C
parameter shapes, Studio app internals (save path, logging, what does and does not
modify slots) and firmware recovery pointers. Where it disagrees with `SKILL.md`
above, the newer skill wins.

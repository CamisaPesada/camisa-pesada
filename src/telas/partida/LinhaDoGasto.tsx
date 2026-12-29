// "Gasto de energia" da Leitura do plano (item 15 do teste dos amigos, 2026-12-29): o quanto o plano cansa o time.
import { BatteryLow, BatteryMedium, BatteryFull } from 'lucide-react'
import { textoDoGasto, type GastoDeEnergia } from '../../lib/motor/tatica'

export function LinhaDoGasto({ gasto }: { gasto: GastoDeEnergia }) {
  const Icone = gasto.nivel === 'BAIXO' ? BatteryFull : gasto.nivel === 'NORMAL' ? BatteryMedium : BatteryLow
  const cor = gasto.nivel === 'MUITO ALTO' ? 'text-perigo-escuro' : gasto.nivel === 'ALTO' ? 'text-ouro' : 'text-gramado'
  return (
    <li className={`flex items-center gap-1 font-extrabold ${cor}`} title="Postura e marcação mudam o quanto o time cansa por minuto; o cansaço do fim do jogo continua na rodada seguinte.">
      <Icone size={14} aria-hidden /> {textoDoGasto(gasto)}
    </li>
  )
}

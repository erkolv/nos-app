import { GlassActionButton } from '@/components/liquid-glass'
import { casaApi } from '../lib/casa'

// Botão de vidro: Deploy -> Deploying -> Deployed.
// A ação entregue ao botão é a verificação real do servidor (a mesma do painel), sem temporizador.
export default function DeployButton({ onDone }) {
  return (
    <GlassActionButton
      material="tinted"
      className="bg-neutral-900 text-white"
      pendingLabel="Deploying"
      successLabel="Deployed"
      onAction={async () => { await casaApi('admin?action=status'); onDone?.() }}
    >
      Deploy
    </GlassActionButton>
  )
}

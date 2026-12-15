import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsFeatureSignMessage } from '@/features/tools/tools-feature-sign-message'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const router = useRouter()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <WalletUiConnectButton connect={connect} size="lg">
          Connect Wallet
        </WalletUiConnectButton>
      )}
      {account ? <ToolsFeatureSignMessage signMessages={wallet.signMessages} /> : null}
      <Button onPress={() => router.push('/tools/wallet-actions' as never)} variant="outline">
        Wallet actions (sign a message)
      </Button>
      <Button onPress={() => router.push('/settings' as never)} variant="outline">
        Settings & cluster
      </Button>
    </ShellUiPage>
  )
}

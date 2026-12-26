import { Link, useSearchParams } from 'react-router-dom'
import { Alert } from '../components/Alert'
import { Card } from '../components/ui/Card/Card'
import { Container, Section } from '../components/ui/Layout/Layout'
import { usePageSeo } from '../lib/usePageSeo'
import { ShopFooter, ShopHeader } from '../features/shop/components/ShopShell'
import '../features/shop/shop.css'

const TITLE = 'Paiement TAGGO'
const DESCRIPTION = 'Retour de Stripe après votre paiement TAGGO.'

/**
 * Retour de Stripe Checkout (étape 9).
 *
 * Cette page ne DÉCLENCHE RIEN et ne DÉCLARE RIEN : elle n'affiche aucun
 * statut de commande. La validation du paiement, le passage à `paid` et
 * l'attribution des TAGGO sont des opérations STRICTEMENT serveur, déclenchées
 * par le webhook Stripe après vérification de la signature.
 *
 * Le navigateur ne peut donc pas faire semblant d'un paiement réussi : au
 * mieux il affiche un accusé de réception, jamais une confirmation métier.
 */
export function CheckoutSuccessPage() {
  usePageSeo({ title: TITLE, description: DESCRIPTION, canonicalPath: '/checkout/success', noindex: true })
  const [params] = useSearchParams()
  const sessionId = params.get('session_id')

  return (
    <div className="shop-page">
      <ShopHeader />
      <main className="shop-main">
        <Container size="sm">
          <Section spacing="md">
            <Card as="section" className="shop-checkout__success">
              <h1>Merci pour votre commande</h1>
              <Alert type="info">
                Nous finalisons votre commande : la confirmation du paiement arrive en général en
                quelques secondes. Votre TAGGO apparaît ensuite dans « Mes TAGGO », prêt à être
                activé.
              </Alert>
              {sessionId ? (
                <p className="shop-checkout__status">
                  Référence de paiement : <strong>{sessionId}</strong>
                </p>
              ) : null}
              <p className="shop-checkout__note">
                Un TAGGO est attribué par exemplaire commandé, une fois le paiement confirmé.
              </p>
              <div className="shop-checkout__actions">
                <Link className="taggo-button taggo-button--primary" to="/dashboard/orders">
                  Voir mes commandes
                </Link>
                <Link className="taggo-button taggo-button--ghost" to="/shop">
                  Retour à la boutique
                </Link>
              </div>
            </Card>
          </Section>
        </Container>
      </main>
      <ShopFooter />
    </div>
  )
}

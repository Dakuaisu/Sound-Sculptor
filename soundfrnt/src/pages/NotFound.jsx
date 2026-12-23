import { useNavigate } from 'react-router-dom'
import EmptyState from '@/components/ui/EmptyState'
import Button from '@/components/ui/Button'

export default function NotFound() {
  const navigate = useNavigate()
  return <EmptyState mood="Sad" title="There’s nothing here." description="This page doesn’t exist, or it has moved." action={<Button onClick={() => navigate('/')}>Go to the home page</Button>} />
}

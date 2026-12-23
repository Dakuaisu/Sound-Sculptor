import { useLocation, useOutlet } from 'react-router-dom'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import Header from './Header'
import Footer from './Footer'
import { pageVariants } from '@/lib/motion'

export default function Layout() {
  const location = useLocation()
  const outlet = useOutlet()
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-[100dvh] flex-col">
        <Header />
        <main className="flex flex-1 flex-col">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="flex flex-1 flex-col"
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
        </main>
        <Footer />
      </div>
    </MotionConfig>
  )
}

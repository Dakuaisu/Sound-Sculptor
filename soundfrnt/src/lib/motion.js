// Motion tokens and Framer Motion variants; see DESIGN.md "Motion".

const soft = [0.2, 0.7, 0.2, 1]

export const pageVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.3, ease: soft } },
  exit: { opacity: 0, transition: { duration: 0.12 } },
}

export const fadeUp = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.42, ease: soft } },
}

export const stagger = {
  initial: {},
  animate: { transition: { staggerChildren: 0.06 } },
}

export const toastVariants = {
  initial: { opacity: 0, y: -12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: soft } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.12 } },
}

/** Props for a block that rises in once when it scrolls into view. */
export const reveal = { variants: fadeUp, initial: 'initial', whileInView: 'animate', viewport: { once: true, margin: '-80px' } }

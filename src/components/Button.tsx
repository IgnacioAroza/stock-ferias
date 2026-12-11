'use client'

import Link from 'next/link'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'danger'
type Size = 'sm' | 'md'

const BASE =
  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition disabled:cursor-not-allowed disabled:opacity-50'

const VARIANT: Record<Variant, string> = {
  primary: 'bg-orange-400 text-zinc-900 hover:bg-orange-300',
  secondary:
    'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700',
  danger: 'bg-red-500/80 text-white hover:bg-red-500',
}

const SIZE: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
}

type CommonProps = {
  variant?: Variant
  size?: Size
  className?: string
  children: ReactNode
}

type ButtonAsButton = CommonProps &
  Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'disabled' | 'title' | 'type'> & {
    href?: undefined
  }

type ButtonAsLink = CommonProps & { href: string }

export default function Button(props: ButtonAsButton | ButtonAsLink) {
  const { variant = 'primary', size = 'md', className = '', children } = props
  const classes = `${BASE} ${VARIANT[variant]} ${SIZE[size]} ${className}`

  if ('href' in props && props.href) {
    return (
      <Link href={props.href} className={classes}>
        {children}
      </Link>
    )
  }

  const { onClick, disabled, title, type = 'button' } = props as ButtonAsButton
  return (
    <button type={type} onClick={onClick} disabled={disabled} title={title} className={classes}>
      {children}
    </button>
  )
}

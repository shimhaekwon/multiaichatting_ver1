import { fileOpen } from 'browser-fs-access'
import { cx } from '~/utils'
import { ClipboardEventHandler, FC, ReactNode, memo, useCallback, useRef, useState } from 'react'
import { GoImage } from 'react-icons/go'
import { RiDeleteBackLine } from 'react-icons/ri'
import Button from '../Button'
import TextInput from './TextInput'

interface Props {
  mode: 'full' | 'compact'
  onSubmit: (value: string, image?: File) => void
  className?: string
  disabled?: boolean
  placeholder?: string
  actionButton?: ReactNode | null
  autoFocus?: boolean
  supportImageInput?: boolean
}

const ChatMessageInput: FC<Props> = (props) => {
  const { placeholder } = props

  const [value, setValue] = useState('')
  const [image, setImage] = useState<File | undefined>(undefined)
  const formRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const onFormSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      if (value.trim()) {
        props.onSubmit(value, image)
      }
      setValue('')
      setImage(undefined)
    },
    [image, props, value],
  )

  const onValueChange = useCallback((v: string) => {
    setValue(v)
  }, [])

  const selectImage = useCallback(async () => {
    const file = await fileOpen({
      mimeTypes: ['image/jpg', 'image/jpeg', 'image/png', 'image/gif'],
      extensions: ['.jpg', '.jpeg', '.png', '.gif'],
    })
    setImage(file)
    inputRef.current?.focus()
  }, [])

  const onPaste: ClipboardEventHandler<HTMLTextAreaElement> = useCallback((event) => {
    const files = event.clipboardData.files
    if (!files.length) {
      return
    }
    const imageFile = Array.from(files).find((file) => file.type.startsWith('image/'))
    if (imageFile) {
      event.preventDefault()
      setImage(imageFile)
      inputRef.current?.focus()
    }
  }, [])

  return (
    <form className={cx('flex flex-row items-center gap-3', props.className)} onSubmit={onFormSubmit} ref={formRef}>
      {props.mode === 'full' && props.supportImageInput && (
        <GoImage size={22} color="#707070" className="cursor-pointer" onClick={selectImage} title="Image input" />
      )}
      <div className="w-full flex flex-col justify-center">
        {image && (
          <div className="flex flex-row items-center w-fit mb-1 gap-1">
            <span className="text-xs text-primary-text font-semibold cursor-default">{image.name}</span>
            <RiDeleteBackLine size={10} className="cursor-pointer" onClick={() => setImage(undefined)} />
          </div>
        )}
        <TextInput
          ref={inputRef}
          formref={formRef}
          name="input"
          disabled={props.disabled}
          placeholder={placeholder as string}
          value={value}
          onValueChange={onValueChange}
          autoFocus={props.autoFocus}
          onPaste={props.supportImageInput ? onPaste : undefined}
        />
      </div>
      {props.actionButton || <Button text="-" className="invisible" size={props.mode === 'full' ? 'normal' : 'tiny'} />}
    </form>
  )
}

export default memo(ChatMessageInput)

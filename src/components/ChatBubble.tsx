import styles from '../styles/Chat.module.css'

interface Props {
  role: 'assistant' | 'user'
  content: string
}

export default function ChatBubble({ role, content }: Props) {
  const isUser = role === 'user'

  return (
    <div className={`${styles.row} ${isUser ? styles.userRow : styles.assistantRow}`}>
      <div className={`${styles.bubble} ${isUser ? styles.userBubble : styles.assistantBubble}`}>
        <div className={styles.roleLine}>
          <span className={styles.roleIcon}>{isUser ? '👤' : '🤖'}</span>
          <span className={styles.roleName}>{isUser ? '用户' : 'Claude'}</span>
        </div>
        <div className={styles.content}>
          {content.split('\n').map((line, i) => (
            <div key={i}>{line || ' '}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

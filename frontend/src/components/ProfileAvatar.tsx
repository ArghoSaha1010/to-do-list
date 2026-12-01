export default function ProfileAvatar({ picture, fallback, className = '' }: { picture?: string | null; fallback: string; className?: string }) {
  return <span className={`profile-avatar ${className}`}>{picture ? <img src={picture} alt=""/> : fallback}</span>;
}

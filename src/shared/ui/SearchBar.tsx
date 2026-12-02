import styles from "./SearchBar.module.scss";
import { RiSearch2Line } from "react-icons/ri";

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  trailing?: React.ReactNode;
  onFocus?: () => void;
  autoFocus?: boolean;
  /** Used by the search hints overlay to blur the input on dismiss. */
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
}

export default function SearchBar({
  value,
  onChange,
  placeholder = "Что вы ищете?",
  trailing,
  onFocus,
  autoFocus,
  inputRef,
  onKeyDown,
}: Props) {
  return (
    <div className={styles.searchBar}>
      <section>
        <RiSearch2Line size={20} className={styles.searchBarIcon} />
        <input
          ref={inputRef}
          type="text"
          className={styles.searchBarInput}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          autoFocus={autoFocus}
        />
      </section>
      {trailing && <div className={styles.searchBarTrailing}>{trailing}</div>}
    </div>
  );
}

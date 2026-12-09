import { useSignUpModal } from "@/features/auth/context/SignUpModalContext";

interface FooterLinkGroupProps {
    title: string;
    links: {
        label: string;
        href?: string;
        action?: string
    }[];
    linkStyle?: string;
}

export default function FooterLinkGroup({ title, links, linkStyle }: FooterLinkGroupProps) {
    const { openSignUp, openLogin } = useSignUpModal();
    const handleAccountClick = (action: string) => {
        switch (action) {
            case ("login"):
                openLogin();
                break;
            case ("signup"):
                openSignUp();
                break;
            case ("guest"):
                openSignUp();
                break;
        }
    }
    return (
        <nav aria-label={title}>
            <h3 className="body-medium uppercase tracking-wide">
                {title}
            </h3>

            <ul className="mt-4 space-y-2">
                {links.map((link) => {
                    const { action, label, href } = link;

                    return (
                        <li key={label}>
                            {href &&
                                <a href={href} className={linkStyle}>
                                    {label}
                                </a>
                            }
                            {action &&
                                <button
                                    onClick={() => handleAccountClick(action!)}
                                >{link.label}</button>
                            }
                        </li>
                    )
                })}
            </ul>
        </nav>
    );
}

import FooterLinkGroup from "./FooterLinkGroup";
import Copyright from "./Copyright";
import Logo from "@/components/common/Logo";

const productLinks = [
    { label: "Home", href: "#home" },
    { label: "Features", href: "#features" },
    { label: "How it works", href: "#how-it-works" },
    { label: "FAQ", href: "#faq" },
];

const accountLinks = [
    { label: "Home", href: "#home" },
    { label: "Log in", action: "login" },
    { label: "Sign up", action: "signup" },
    { label: "Guest Access", action: "guest" },
];

const projectUrl = "https://github.com/chingu-voyages/V63-tier3-team-31";

const linkStyle =
    "body-regular text-muted-foreground transition-colors hover:text-primary";

function GithubIcon() {
    return (
        <svg
            aria-hidden="true"
            className="size-4 fill-current"
            viewBox="0 0 16 16"
        >
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
        </svg>
    );
}

export default function Footer() {
    return (
        <footer className="border-t bg-background">
            <div className="landing-container">

                {/* Desktop footer */}
                <div className="hidden py-12 md:block">

                    <div className="flex justify-between gap-12">

                        {/* Brand */}
                        <div className="max-w-sm">
                            <Logo />

                            <p className="body-regular mt-3 leading-relaxed text-muted-foreground">
                                The modern simple event management platform
                                for creators and community hosts.
                            </p>
                        </div>

                        {/* Navigation columns */}
                        <div className="flex gap-16">
                            <FooterLinkGroup
                                title="Product"
                                links={productLinks}
                                linkStyle={linkStyle}
                            />

                            <FooterLinkGroup
                                title="Account"
                                links={accountLinks}
                            />
                        </div>

                    </div>

                    {/* Bottom section */}
                    <div className="mt-8 flex items-center justify-between gap-4 border-t pt-6">

                        <Copyright />

                        <nav
                            aria-label="Project link"
                            className="flex items-center gap-6"
                        >
                            <a
                                href={projectUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center gap-2 ${linkStyle}`}
                            >
                                <GithubIcon />
                                <span>View on Github</span>
                            </a>
                        </nav>

                    </div>
                </div>

                {/* Tablet and mobile footer */}
                <div className="flex flex-col items-center gap-4 py-6 text-center md:hidden">

                    <Logo />

                    <nav
                        aria-label="Footer navigation"
                        className="flex flex-wrap justify-center gap-x-4 gap-y-2"
                    >
                        {productLinks.map((link) => (
                            <a
                                key={link.href}
                                href={link.href}
                                className={linkStyle}
                            >
                                {link.label}
                            </a>
                        ))}

                        <a
                            href={projectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-2 ${linkStyle}`}
                        >
                            <GithubIcon />
                            <span>View on Github</span>
                        </a>
                    </nav>

                    <Copyright />

                </div>

            </div>
        </footer>
    );
}
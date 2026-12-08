import Link from "next/link";

const email = (
  <a href="mailto:nobnob@madaputra.my.id">nobnob@madaputra.my.id</a>
);

export const englishLegal = {
  privacy: {
    title: "Privacy Policy",
    description:
      "How we collect, use, store, and protect your information, and your choices and rights regarding that information.",
    sections: [
      {
        id: "pengelola",
        title: "Operator and scope of this policy",
        content: (
          <>
            <p>
              Team NobNob operates NobNob to help small businesses plan and
              manage social media content. This policy explains how we handle
              personal data and business information when you use our services.
            </p>
            <p>
              This policy applies together with our{" "}
              <Link href="/terms">Terms of Service</Link>. For privacy questions
              or requests, contact {email}.
            </p>
          </>
        ),
      },
      {
        id: "data",
        title: "Information we collect",
        content: (
          <>
            <ul>
              <li>
                <strong>Account information:</strong> your email address, and
                the name and profile picture provided by Google with your
                permission when you sign in. We do not request or receive your
                Google account password.
              </li>
              <li>
                <strong>Business information:</strong> the business name,
                description, and content preferences you provide.
              </li>
              <li>
                <strong>Content materials:</strong> titles, concepts, scripts,
                duration, captions, hashtags, schedules, upload status, and post
                links you enter.
              </li>
              <li>
                <strong>Public post information:</strong> descriptions,
                publication dates, cover images, and interaction statistics
                available when you request information about a TikTok post.
              </li>
              <li>
                <strong>Communications:</strong> information you provide when
                contacting us for support, questions, or data-related requests.
              </li>
              <li>
                <strong>Usage information:</strong> access and device
                information needed to operate the service, maintain security,
                and resolve issues.
              </li>
            </ul>
            <p>
              Do not enter customers’ personal data, payment information,
              passwords, or other sensitive information that is unnecessary for
              managing business content.
            </p>
          </>
        ),
      },
      {
        id: "tujuan",
        title: "How we use information",
        content: (
          <>
            <p>
              We use information to provide the services you request, identify
              your account, store your business profile and content materials,
              display post information, and help you plan uploads.
            </p>
            <p>
              We also use information to provide support, respond to
              data-related requests, prevent misuse, maintain service security,
              and meet applicable legal obligations.
            </p>
            <p>
              We limit the use of information to the purposes described in this
              policy. If a new use requires additional consent or permission, we
              will request it before that use takes place.
            </p>
          </>
        ),
      },
      {
        id: "kerahasiaan",
        title: "Confidentiality of business information",
        content: (
          <>
            <p>
              Business profiles and content materials stored in NobNob are not
              published to other users. Each account manages one business;
              shared access with other members is not currently available.
            </p>
            <p>
              We do not sell your personal data or business materials. Team
              NobNob may handle information as necessary for support, service
              operations, security, or compliance with legal obligations.
            </p>
          </>
        ),
      },
      {
        id: "tiktok",
        title: "Information from TikTok",
        content: (
          <>
            <p>
              When you provide a post link and request its information, NobNob
              may obtain information publicly available on TikTok. Links added
              to a Post may be stored with your content materials. Information
              and statistics displayed when retrieved are not currently kept as
              a permanent archive in NobNob.
            </p>
            <p>
              Availability follows TikTok’s privacy settings and policies.
              NobNob does not request your TikTok password or provide access to
              private posts through public links.
            </p>
            <p>
              Where account connections are enabled for you, you may authorize
              NobNob through TikTok to read your profile name, avatar, public
              videos, and statistics for monitoring and performance history.
              Connection information needed to maintain this permission is
              stored with protection and restricted access. You may disconnect
              in NobNob and revoke permission in TikTok settings. NobNob stops
              using that connection after you disconnect. Access is limited
              during testing and subject to TikTok authorization. Disconnecting
              does not delete saved Posts or original TikTok posts.
            </p>
          </>
        ),
      },
      {
        id: "ai",
        title: "Conversations and use of AI",
        content: (
          <>
            <p>
              AI Studio stores messages you send, conversation titles, and
              conversation times in your account so you can reopen them. You can
              rename conversations. Unsent text is only available temporarily
              while using the page and does not become saved conversation
              history.
            </p>
            <p>
              When AI Studio is active, the AI provider processes your messages,
              relevant conversation history, business profile, and content
              information to generate replies. If you request a prediction, the
              prediction service processes details of the planned post and
              summarized statistics from your connected TikTok account.
            </p>
            <p>
              Other users’ business data is not used as material for your
              conversations.
            </p>
          </>
        ),
      },
      {
        id: "penyedia",
        title: "Sharing information with others",
        content: (
          <>
            <p>
              We use service providers to operate NobNob. Information may be
              processed by the following parties as needed to provide the
              service:
            </p>
            <ul>
              <li>
                <strong>Google,</strong> for signing in with your Google
                account. See{" "}
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google’s Privacy Policy
                </a>
                .
              </li>
              <li>
                <strong>Supabase,</strong> for account services and storage of
                application information. See{" "}
                <a
                  href="https://supabase.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Supabase’s Privacy Policy
                </a>
                .
              </li>
              <li>
                <strong>TikTok,</strong> when you request information about
                posts on its service. See{" "}
                <a
                  href="https://www.tiktok.com/legal/page/row/privacy-policy/en"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  TikTok’s Privacy Policy
                </a>
                .
              </li>
              <li>
                <strong>Hosting providers,</strong> to serve the website and
                maintain service operations.
              </li>
            </ul>
            <p>
              We may disclose information where required by law or a valid
              request from an authorized authority, limiting disclosure to the
              information necessary.
            </p>
            <p>
              These providers may process information in other countries. The
              location and handling of information follow each provider’s
              services and policies; we do not promise that all information is
              stored in Indonesia.
            </p>
          </>
        ),
      },
      {
        id: "cookie",
        title: "Cookies and your choices",
        content: (
          <>
            <p>
              NobNob uses cookies required for signing in and using your account
              securely. Restricting these cookies in your browser may prevent
              parts of the service from functioning.
            </p>
            <p>
              Your language preference may be remembered in your browser when
              you revisit these policy pages.
            </p>
            <p>
              You can choose which business information and content materials to
              enter. You may also stop using the service or sign out. Signing
              out does not delete information you have already saved.
            </p>
          </>
        ),
      },
      {
        id: "penyimpanan",
        title: "Information retention and protection",
        content: (
          <>
            <p>
              We retain information as needed to provide the service, handle
              user requests, maintain security, or meet applicable legal
              obligations. Retention periods may differ depending on the type of
              information and its purpose. There is currently no single
              automatic deletion period for all information.
            </p>
            <p>
              We apply access restrictions and safeguards to protect information
              against unauthorized access or use. However, no service can
              guarantee complete security. Keep your account and devices secure
              and promptly report suspected misuse.
            </p>
            <p>
              Deleting information from the active service does not always
              immediately remove backups or records that providers may still
              need to retain for legitimate purposes.
            </p>
          </>
        ),
      },
      {
        id: "permintaan",
        title: "Your personal data rights and requests",
        content: (
          <>
            <p>
              You may contact us to request an explanation of personal data
              processing, access to or a copy of your data, correction of
              inaccurate information, restriction or termination of use, or
              deletion of data or your account. You may also withdraw consent
              where particular processing depends on your consent. Requests are
              handled in accordance with applicable rights and obligations.
            </p>
            <p>
              Send requests to {email}, preferably using your registered account
              email, and explain your request. Do not include passwords or other
              confidential information. We may request additional information
              needed to verify your identity and authority.
            </p>
            <p>
              We will explain the follow-up actions and any applicable
              limitations. Some information may need to be retained to meet
              legal obligations or resolve disputes. Requests concerning Google
              accounts and original TikTok posts should be directed to those
              platforms.
            </p>
          </>
        ),
      },
      {
        id: "perubahan",
        title: "Policy changes",
        content: (
          <p>
            We may update this policy when the service or our
            information-handling practices change. The update date appears on
            this page. Important changes will be communicated through the
            service or available contact channels; new consent will be requested
            where necessary.
          </p>
        ),
      },
      {
        id: "kontak",
        title: "Privacy contact",
        content: (
          <>
            <p>
              Operator: <strong>Team NobNob</strong>.
            </p>
            <p>
              Privacy questions, complaints, and requests may be sent to {email}
              .
            </p>
          </>
        ),
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    description: "Terms for using NobNob to help manage your business content.",
    sections: [
      {
        id: "pengelola",
        title: "Operator and services",
        content: (
          <>
            <p>
              NobNob is operated by Team NobNob as a capstone project to help
              small businesses manage social media content. Services include
              creating and managing Posts, concepts and scripts, captions,
              hashtags, schedules, and links to TikTok posts.
            </p>
            <p>
              By using the service, you agree to these terms. Data handling is
              described in our <Link href="/privacy">Privacy Policy</Link>. If
              you do not agree, stop using the service and contact the operator
              to discuss your data.
            </p>
          </>
        ),
      },
      {
        id: "akses",
        title: "Accounts and access",
        content: (
          <>
            <p>
              NobNob offers registration through Google accounts. Each user
              creates one business profile during onboarding. Business data and
              content are accessible only to the respective account owner.
              Shared access for multiple managers is not yet available.
            </p>
            <p>
              Use accurate identity information, keep your Google account and
              devices secure, and notify the operator if you suspect
              unauthorized access. You are responsible for protecting access to
              the account used to manage your business.
            </p>
          </>
        ),
      },
      {
        id: "konten",
        title: "Content and user responsibilities",
        content: (
          <>
            <p>
              You retain the rights to the content you enter. You authorize Team
              NobNob to store, process, and display that content as needed to
              provide the service for your workspace.
            </p>
            <p>
              Ensure that you have rights or permission for the materials,
              links, and business information you enter. Review scripts,
              captions, hashtags, schedules, and factual accuracy before using
              or publishing them. Access to business content is restricted to
              its owner.
            </p>
            <p>
              Scheduling in NobNob records an upload plan. Users still upload
              content manually to TikTok and then link it in NobNob. Saving a
              schedule or changing a Post’s status does not automatically
              publish content to TikTok.
            </p>
          </>
        ),
      },
      {
        id: "larangan",
        title: "Prohibited use",
        content: (
          <ul>
            <li>
              Accessing another person’s account, workspace, or data without
              permission.
            </li>
            <li>
              Submitting materials that violate the law, intellectual property,
              privacy, or other rights.
            </li>
            <li>
              Misusing the service, sending excessive requests, disrupting
              operations, or attempting to bypass access restrictions and
              verification on other platforms.
            </li>
            <li>
              Entering passwords, access tokens, or sensitive personal data in
              content fields not intended for that information.
            </li>
          </ul>
        ),
      },
      {
        id: "pihak-ketiga",
        title: "TikTok and third-party services",
        content: (
          <>
            <p>
              NobNob uses third-party services, including Google for sign-in and
              Supabase for authentication and data storage. Users are also
              subject to third-party terms when using those services.
            </p>
            <p>
              Currently available TikTok detail retrieval reads metadata and
              statistics from public post links provided by users. Results may
              be incomplete, delayed, or unavailable. This feature does not
              guarantee access to all posts on an account, ownership
              verification, or real-time figures.
            </p>
            <p>
              TikTok connections are available for limited testing where enabled
              for your account. You authorize access to the profile information,
              public videos, and statistics required for the service. NobNob
              does not claim TikTok approval for general availability or
              represent TikTok. You may disconnect without deleting your saved
              content. You can revoke NobNob’s permission in TikTok settings.
            </p>
          </>
        ),
      },
      {
        id: "ai-prediksi",
        title: "AI and performance predictions",
        content: (
          <>
            <p>
              AI Studio lets you save and continue conversations, search your
              history, and rename conversations. Sent messages are stored in
              your account. Unsent text is not saved as history and may be lost
              when the page is closed or reloaded. AI replies and predictions are available when
              their respective services are active.
            </p>
            <p>
              AI outputs and predictions are assistance or
              estimates, may be inaccurate, and must be reviewed by the user.
              They do not guarantee view counts, increased sales, or promotional
              success.
            </p>
          </>
        ),
      },
      {
        id: "ketersediaan",
        title: "Costs, availability, and limitations",
        content: (
          <>
            <p>
              At this stage, Team NobNob does not charge for use of the
              application. You are responsible for internet access and any
              third-party services you choose to use. Changes to NobNob’s
              service fees will be announced before taking effect.
            </p>
            <p>
              The service depends on networks, hosting, and other providers.
              Team NobNob does not guarantee uninterrupted or error-free
              availability, or that third-party data is always complete and
              current. Keep copies of important business materials.
            </p>
            <p>
              Team NobNob will address issues according to its capabilities and
              applicable obligations. These terms are not intended to remove
              user rights or operator responsibilities required by applicable
              law.
            </p>
          </>
        ),
      },
      {
        id: "penghentian",
        title: "Termination of access and data",
        content: (
          <>
            <p>
              Users may stop using the service. Team NobNob may restrict or
              terminate service to address misuse, security issues, or
              discontinuation of the service.
            </p>
            <p>
              Signing out or stopping use does not automatically delete all
              previously submitted data. Requests for access to or deletion of
              data are handled through the operator as described in the Privacy
              Policy.
            </p>
          </>
        ),
      },
      {
        id: "perubahan",
        title: "Changes to these terms",
        content: (
          <p>
            These terms may be updated as the service changes. The update date
            appears on this page. Material changes affecting use or data
            processing will be communicated through available channels before
            taking effect.
          </p>
        ),
      },
      {
        id: "kontak",
        title: "Contact the operator",
        content: (
          <>
            <p>
              Service operator: <strong>Team NobNob</strong>.
            </p>
            <p>
              Service questions, complaints, or requests may be sent to {email}.
            </p>
          </>
        ),
      },
    ],
  },
};

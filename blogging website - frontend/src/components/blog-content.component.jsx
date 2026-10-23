const Img = ({ url, caption }) => {
    return (
        <div>
            <img src={url} />
            { caption.length ? <p className="w-full text-center my-3 md:mb-12 text-base text-dark-grey">{caption}</p> : "" }
        </div>
    )
}

const Quote = ({ quote, caption }) => {
    return (
        <div className="bg-purple/10 p-3 pl-5 border-l-4 border-purple">
            <p className="text-xl leading-10 md:text-2xl">{quote}</p>
            {caption.length ? <p className="w-full text-purple text-base">{caption}</p> : ""}
        </div>
    )
}

const List = ({ style, items }) => {
    return (
        <ol className={`pl-5 ${ style == "ordered" ? " list-decimal " : " list-disc " }`}>

            {
                items.map((listItem, i) => {
                    return <li key={i} className="my-4" dangerouslySetInnerHTML={{ __html: listItem }}></li>
                })
            }

        </ol>
    )
}

const BlogContent = ({ block }) => {
    
    let { type, data } = block;

    if(type == "paragraph"){
        return <p dangerouslySetInnerHTML={{ __html: data.text }}></p>
    }

    if(type == "header"){
        const level = Math.max(2, Math.min(6, Number(data.level) || 2));
        const Heading = `h${level}`;
        const headingClasses = {
            2: "text-4xl",
            3: "text-3xl",
            4: "text-2xl",
            5: "text-xl",
            6: "text-lg",
        };
        return <Heading className={`${headingClasses[level]} font-bold`} dangerouslySetInnerHTML={{ __html: data.text }} />
    }

    if(type == "image"){
        return <Img url={data.file.url} caption={data.caption} />
    }

    if(type == "quote"){
        return <Quote quote={data.text} caption={data.caption} />
    }

    if(type == "list"){
        return <List style={data.style} items={data.items} />
    }
}

export default BlogContent;
